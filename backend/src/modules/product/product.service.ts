// src/modules/product/product.service.ts

import { prisma } from "../../config/db.js";
import {
  NotFoundError,
  ConflictError,
  BadRequestError,
} from "../../utils/apiError.js";
import type {
  CreateProductInput,
  UpdateProductInput,
  GetProductsInput,
} from "./product.schema.js";
import { deleteMultipleImages } from "../../lib/cloudinary.js";

// ─────────────────────────────────────────
// GET ALL PRODUCTS
// ─────────────────────────────────────────
export const getAll = async (filters: GetProductsInput) => {
  const {
    page,
    limit,
    search,
    categoryId,
    brandId,
    isActive,
    isFeatured,
    isNewArrival,
    sortBy,
    sortOrder,
  } = filters;

  const skip = (page - 1) * limit;

  const where = {
    deletedAt: null,
    ...(isActive !== undefined && { isActive }),
    ...(isFeatured !== undefined && { isFeatured }),
    ...(isNewArrival !== undefined && { isNewArrival }),
    ...(categoryId && { categoryId }),
    ...(brandId && { brandId }),
    ...(search && {
      OR: [
        {
          name: {
            contains: search,
            mode: "insensitive" as const,
          },
        },
        {
          description: {
            contains: search,
            mode: "insensitive" as const,
          },
        },
      ],
    }),
  };

  const [products, total] = await Promise.all([
    prisma.product.findMany({
      where,
      skip,
      take: limit,
      orderBy: { [sortBy]: sortOrder },
      select: {
        id: true,
        name: true,
        slug: true,
        shortDescription: true,
        isActive: true,
        isFeatured: true,
        isNewArrival: true,
        createdAt: true,
        brand: {
          select: {
            id: true,
            name: true,
            slug: true,
            logoUrl: true,
          },
        },
        category: {
          select: {
            id: true,
            name: true,
            slug: true,
          },
        },
        images: {
          where: { isPrimary: true },
          select: {
            imageUrl: true,
            altText: true,
          },
          take: 1,
        },
        variants: {
          where: { isActive: true },
          select: {
            price: true,
            compareAtPrice: true,
          },
        },
        _count: {
          select: { variants: true },
        },
      },
    }),
    prisma.product.count({ where }),
  ]);

  return { products, total };
};

// ─────────────────────────────────────────
// GET BY ID — full details
// ─────────────────────────────────────────
export const getById = async (id: string) => {
  const product = await prisma.product.findUnique({
    where: {
      id,
      deletedAt: null,
    },
    include: {
      brand: {
        select: {
          id: true,
          name: true,
          slug: true,
          logoUrl: true,
        },
      },
      category: {
        select: {
          id: true,
          name: true,
          slug: true,
          parent: {
            select: {
              id: true,
              name: true,
              slug: true,
            },
          },
        },
      },
      images: {
        orderBy: { displayOrder: "asc" },
        select: {
          id: true,
          imageUrl: true,
          altText: true,
          isPrimary: true,
          displayOrder: true,
          variantId: true,
        },
      },
      attributes: {
        orderBy: { displayOrder: "asc" },
        select: {
          id: true,
          attributeName: true,
          attributeValue: true,
          displayOrder: true,
        },
      },
      variants: {
        where: { isActive: true },
        orderBy: { displayOrder: "asc" },
        select: {
          id: true,
          sku: true,
          size: true,
          color: true,
          colorHex: true,
          price: true,
          compareAtPrice: true,
          weight: true,
          isActive: true,
          displayOrder: true,
          inventory: {
            select: {
              quantity: true,
              reservedQuantity: true,
              lowStockThreshold: true,
            },
          },
          images: {
            select: {
              imageUrl: true,
              altText: true,
              isPrimary: true,
            },
          },
        },
      },
    },
  });

  if (!product) {
    throw new NotFoundError("Product not found");
  }

  return product;
};

// ─────────────────────────────────────────
// GET BY SLUG
// ─────────────────────────────────────────
export const getBySlug = async (slug: string) => {
  const product = await prisma.product.findUnique({
    where: {
      slug,
      deletedAt: null,
    },
    include: {
      brand: {
        select: {
          id: true,
          name: true,
          slug: true,
          logoUrl: true,
        },
      },
      category: {
        select: {
          id: true,
          name: true,
          slug: true,
          parent: {
            select: {
              id: true,
              name: true,
              slug: true,
            },
          },
        },
      },
      images: {
        orderBy: { displayOrder: "asc" },
        select: {
          id: true,
          imageUrl: true,
          altText: true,
          isPrimary: true,
          displayOrder: true,
          variantId: true,
        },
      },
      attributes: {
        orderBy: { displayOrder: "asc" },
        select: {
          id: true,
          attributeName: true,
          attributeValue: true,
          displayOrder: true,
        },
      },
      variants: {
        where: { isActive: true },
        orderBy: { displayOrder: "asc" },
        select: {
          id: true,
          sku: true,
          size: true,
          color: true,
          colorHex: true,
          price: true,
          compareAtPrice: true,
          isActive: true,
          inventory: {
            select: {
              quantity: true,
              reservedQuantity: true,
              lowStockThreshold: true,
            },
          },
        },
      },
    },
  });

  if (!product) {
    throw new NotFoundError("Product not found");
  }

  return product;
};

// ─────────────────────────────────────────
// CREATE PRODUCT
// ─────────────────────────────────────────
export const create = async (data: CreateProductInput) => {
  // ─────────────────────────────────────────
  // CHECK SLUG IS UNIQUE
  // ─────────────────────────────────────────
  const existingSlug = await prisma.product.findUnique({
    where: { slug: data.slug },
  });

  if (existingSlug) {
    throw new ConflictError(
      `Slug "${data.slug}" is already taken — please use a different slug`,
    );
  }

  // ─────────────────────────────────────────
  // VERIFY BRAND EXISTS
  // ─────────────────────────────────────────
  const brand = await prisma.brand.findUnique({
    where: { id: data.brandId },
  });

  if (!brand) {
    throw new NotFoundError("Brand not found");
  }

  // ─────────────────────────────────────────
  // VERIFY CATEGORY EXISTS
  // ─────────────────────────────────────────
  const category = await prisma.category.findUnique({
    where: { id: data.categoryId },
  });

  if (!category) {
    throw new NotFoundError("Category not found");
  }

  // ─────────────────────────────────────────
  // VALIDATE ONLY ONE PRIMARY IMAGE
  // ─────────────────────────────────────────
  if (data.images && data.images.length > 0) {
    const primaryImages = data.images.filter((img) => img.isPrimary);
    if (primaryImages.length > 1) {
      throw new BadRequestError("Only one image can be marked as primary");
    }
  }

  // ─────────────────────────────────────────
  // CREATE PRODUCT WITH ATTRIBUTES AND IMAGES
  // all in one transaction
  // ─────────────────────────────────────────
  const product = await prisma.$transaction(async (tx) => {
    const newProduct = await tx.product.create({
      data: {
        name: data.name,
        slug: data.slug,
        description: data.description,
        shortDescription: data.shortDescription,
        brandId: data.brandId,
        categoryId: data.categoryId,
        isActive: data.isActive,
        isFeatured: data.isFeatured,
        isNewArrival: data.isNewArrival,
        metaTitle: data.metaTitle,
        metaDescription: data.metaDescription,

        // create attributes if provided
        attributes: data.attributes
          ? {
              create: data.attributes.map((attr) => ({
                attributeName: attr.attributeName,
                attributeValue: attr.attributeValue,
                displayOrder: attr.displayOrder,
              })),
            }
          : undefined,

        // create images if provided
        images: data.images
          ? {
              create: data.images.map((img) => ({
                imageUrl: img.imageUrl,
                publicId: img.publicId,
                altText: img.altText,
                isPrimary: img.isPrimary,
                displayOrder: img.displayOrder,
              })),
            }
          : undefined,
      },
      include: {
        brand: {
          select: { id: true, name: true, slug: true },
        },
        category: {
          select: { id: true, name: true, slug: true },
        },
        attributes: true,
        images: true,
      },
    });

    return newProduct;
  });

  return product;
};

// ─────────────────────────────────────────
// UPDATE PRODUCT
// ─────────────────────────────────────────
export const update = async (id: string, data: UpdateProductInput) => {
  // check product exists
  const existing = await prisma.product.findUnique({
    where: { id, deletedAt: null },
  });

  if (!existing) {
    throw new NotFoundError("Product not found");
  }

  // check slug not taken by another product
  if (data.slug && data.slug !== existing.slug) {
    const slugTaken = await prisma.product.findUnique({
      where: { slug: data.slug },
    });

    if (slugTaken) {
      throw new ConflictError(`Slug "${data.slug}" is already taken`);
    }
  }

  // verify brand exists if being changed
  if (data.brandId && data.brandId !== existing.brandId) {
    const brand = await prisma.brand.findUnique({
      where: { id: data.brandId },
    });

    if (!brand) {
      throw new NotFoundError("Brand not found");
    }
  }

  // verify category exists if being changed
  if (data.categoryId && data.categoryId !== existing.categoryId) {
    const category = await prisma.category.findUnique({
      where: { id: data.categoryId },
    });

    if (!category) {
      throw new NotFoundError("Category not found");
    }
  }

  const product = await prisma.product.update({
    where: { id },
    data: {
      ...(data.name && { name: data.name }),
      ...(data.slug && { slug: data.slug }),
      ...(data.description && { description: data.description }),
      ...(data.shortDescription !== undefined && {
        shortDescription: data.shortDescription,
      }),
      ...(data.brandId && { brandId: data.brandId }),
      ...(data.categoryId && { categoryId: data.categoryId }),
      ...(data.isActive !== undefined && { isActive: data.isActive }),
      ...(data.isFeatured !== undefined && { isFeatured: data.isFeatured }),
      ...(data.isNewArrival !== undefined && {
        isNewArrival: data.isNewArrival,
      }),
      ...(data.metaTitle !== undefined && { metaTitle: data.metaTitle }),
      ...(data.metaDescription !== undefined && {
        metaDescription: data.metaDescription,
      }),
    },
    include: {
      brand: {
        select: { id: true, name: true, slug: true },
      },
      category: {
        select: { id: true, name: true, slug: true },
      },
    },
  });

  return product;
};

// ─────────────────────────────────────────
// SOFT DELETE
// never hard delete — orders reference products
// ─────────────────────────────────────────
export const remove = async (id: string) => {
  const product = await prisma.product.findUnique({
    where: { id, deletedAt: null },
    include: {
      images: {
        select: { publicId: true },
      },
    },
  });

  if (!product) {
    throw new NotFoundError("Product not found");
  }

  // delete images from cloudinary
  const publicIds = product.images
    .map((img) => img.publicId)
    .filter((publicId): publicId is string => publicId !== null);

  if (publicIds.length > 0) {
    await deleteMultipleImages(publicIds);
  }

  // soft delete — just set deletedAt
  await prisma.product.update({
    where: { id },
    data: { deletedAt: new Date() },
  });
};

// ─────────────────────────────────────────
// GET FEATURED PRODUCTS
// for homepage
// ─────────────────────────────────────────
export const getFeatured = async (limit: number = 8) => {
  const products = await prisma.product.findMany({
    where: {
      isFeatured: true,
      isActive: true,
      deletedAt: null,
    },
    take: limit,
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      name: true,
      slug: true,
      shortDescription: true,
      brand: {
        select: { id: true, name: true },
      },
      category: {
        select: { id: true, name: true },
      },
      images: {
        where: { isPrimary: true },
        select: { imageUrl: true, altText: true },
        take: 1,
      },
      variants: {
        where: { isActive: true },
        select: { price: true, compareAtPrice: true },
        orderBy: { price: "asc" },
        take: 1,
      },
    },
  });

  return products;
};

// ─────────────────────────────────────────
// GET NEW ARRIVALS
// for homepage
// ─────────────────────────────────────────
export const getNewArrivals = async (limit: number = 8) => {
  const products = await prisma.product.findMany({
    where: {
      isNewArrival: true,
      isActive: true,
      deletedAt: null,
    },
    take: limit,
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      name: true,
      slug: true,
      shortDescription: true,
      brand: {
        select: { id: true, name: true },
      },
      images: {
        where: { isPrimary: true },
        select: { imageUrl: true, altText: true },
        take: 1,
      },
      variants: {
        where: { isActive: true },
        select: { price: true, compareAtPrice: true },
        orderBy: { price: "asc" },
        take: 1,
      },
    },
  });

  return products;
};
