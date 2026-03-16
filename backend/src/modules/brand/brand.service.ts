// src/modules/brand/brand.service.ts

import { prisma } from "../../config/db.js";
import {
  NotFoundError,
  ConflictError,
  BadRequestError,
} from "../../utils/apiError.js";
import type {
  CreateBrandInput,
  UpdateBrandInput,
  GetBrandsInput,
} from "./brand.schema.js";
import { deleteImage } from "../../lib/cloudinary.js";

// ─────────────────────────────────────────
// GET ALL BRANDS
// ─────────────────────────────────────────
export const getAll = async (filters: GetBrandsInput) => {
  const { page, limit, isActive, search } = filters;
  const skip = (page - 1) * limit;

  const where = {
    ...(isActive !== undefined && { isActive }),
    ...(search && {
      name: {
        contains: search,
        mode: "insensitive" as const,
      },
    }),
  };

  const [brands, total] = await Promise.all([
    prisma.brand.findMany({
      where,
      skip,
      take: limit,
      orderBy: { name: "asc" }, // alphabetical order
      select: {
        id: true,
        name: true,
        slug: true,
        logoUrl: true,
        description: true,
        isActive: true,
        createdAt: true,
        _count: {
          select: {
            products: true, // how many products this brand has
          },
        },
      },
    }),
    prisma.brand.count({ where }),
  ]);

  return { brands, total };
};

// ─────────────────────────────────────────
// GET BY ID
// ─────────────────────────────────────────
export const getById = async (id: string) => {
  const brand = await prisma.brand.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      slug: true,
      logoUrl: true,
      description: true,
      isActive: true,
      createdAt: true,
      updatedAt: true,
      _count: {
        select: {
          products: true,
        },
      },
    },
  });

  if (!brand) {
    throw new NotFoundError("Brand not found");
  }

  return brand;
};

// ─────────────────────────────────────────
// GET BY SLUG
// ─────────────────────────────────────────
export const getBySlug = async (slug: string) => {
  const brand = await prisma.brand.findUnique({
    where: { slug },
    select: {
      id: true,
      name: true,
      slug: true,
      logoUrl: true,
      description: true,
      isActive: true,
      createdAt: true,
      updatedAt: true,
      _count: {
        select: {
          products: true,
        },
      },
    },
  });

  if (!brand) {
    throw new NotFoundError("Brand not found");
  }

  return brand;
};

// ─────────────────────────────────────────
// CREATE BRAND
// ─────────────────────────────────────────
export const create = async (data: CreateBrandInput) => {
  // check slug is unique
  const existingSlug = await prisma.brand.findUnique({
    where: { slug: data.slug },
  });

  if (existingSlug) {
    throw new ConflictError(
      `Slug "${data.slug}" is already taken — please use a different slug`,
    );
  }

  // check name is unique
  const existingName = await prisma.brand.findFirst({
    where: {
      name: {
        equals: data.name,
        mode: "insensitive",
      },
    },
  });

  if (existingName) {
    throw new ConflictError(`Brand "${data.name}" already exists`);
  }

  const brand = await prisma.brand.create({
    data: {
      name: data.name,
      slug: data.slug,
      description: data.description,
      logoUrl: data.logoUrl,
      logoPublicId: data.logoPublicId,
      isActive: data.isActive,
    },
    select: {
      id: true,
      name: true,
      slug: true,
      logoUrl: true,
      description: true,
      isActive: true,
      createdAt: true,
    },
  });

  return brand;
};

// ─────────────────────────────────────────
// UPDATE BRAND
// ─────────────────────────────────────────
export const update = async (id: string, data: UpdateBrandInput) => {
  // check brand exists
  const existing = await prisma.brand.findUnique({
    where: { id },
  });

  if (!existing) {
    throw new NotFoundError("Brand not found");
  }

  // check slug not taken by another brand
  if (data.slug && data.slug !== existing.slug) {
    const slugTaken = await prisma.brand.findUnique({
      where: { slug: data.slug },
    });

    if (slugTaken) {
      throw new ConflictError(
        `Slug "${data.slug}" is already taken — please use a different slug`,
      );
    }
  }

  // check name not taken by another brand
  if (data.name && data.name !== existing.name) {
    const nameTaken = await prisma.brand.findFirst({
      where: {
        name: { equals: data.name, mode: "insensitive" },
        NOT: { id },
      },
    });

    if (nameTaken) {
      throw new ConflictError(`Brand "${data.name}" already exists`);
    }
  }

  // ✅ if logo is being replaced — delete old one from cloudinary
  if (
    data.logoUrl &&
    data.logoUrl !== existing.logoUrl &&
    existing.logoPublicId
  ) {
    await deleteImage(existing.logoPublicId);
  }

  const brand = await prisma.brand.update({
    where: { id },
    data: {
      ...(data.name && { name: data.name }),
      ...(data.slug && { slug: data.slug }),
      ...(data.description !== undefined && {
        description: data.description,
      }),
      ...(data.logoUrl !== undefined && { logoUrl: data.logoUrl }),
      ...(data.logoPublicId !== undefined && {
        logoPublicId: data.logoPublicId, // ✅ UPDATE publicId
      }),
      ...(data.isActive !== undefined && { isActive: data.isActive }),
    },
    select: {
      id: true,
      name: true,
      slug: true,
      logoUrl: true,
      description: true,
      isActive: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  return brand;
};;

// ─────────────────────────────────────────
// DELETE BRAND
// ─────────────────────────────────────────
export const remove = async (id: string) => {
  const brand = await prisma.brand.findUnique({
    where: { id },
    include: {
      _count: {
        select: { products: true },
      },
    },
  });

  if (!brand) {
    throw new NotFoundError("Brand not found");
  }

  // prevent deleting brand that has products
  if (brand._count.products > 0) {
    throw new BadRequestError(
      `Cannot delete — this brand has ${brand._count.products} products. Reassign them first`,
    );
  }
  // ✅ delete logo from cloudinary before deleting brand
  if (brand.logoPublicId) {
    await deleteImage(brand.logoPublicId);
  }

  await prisma.brand.delete({ where: { id } });
};;
