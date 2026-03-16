import { prisma } from "../../config/db.js";
import {
  NotFoundError,
  ConflictError,
  BadRequestError,
} from "../../utils/apiError.js";
import type {
  CreateCategoryInput,
  UpdateCategoryInput,
  GetCategoriesInput,
} from "./category.schema.js";
import { deleteImage } from "../../lib/cloudinary.js";


// GET ALL CATEGORIES

export const getAll = async (filters: GetCategoriesInput) => {
  const { page, limit, isActive, parentId, search } = filters;
  const skip = (page - 1) * limit;

  const where = {
    // filter by isActive if provided
    ...(isActive !== undefined && { isActive }),

    // filter by parentId if provided
    // null means top level categories
    ...(parentId !== undefined && { parentId }),

    // search by name if provided
    ...(search && {
      name: {
        contains: search,
        mode: "insensitive" as const, // case insensitive search
      },
    }),
  };

  // run both queries in parallel — faster than sequential
  const [categories, total] = await Promise.all([
    prisma.category.findMany({
      where,
      skip,
      take: limit,
      orderBy: [
        { displayOrder: "asc" }, // respect display order first
        { createdAt: "desc" }, // then newest first
      ],
      include: {
        parent: {
          select: {
            id: true,
            name: true,
            slug: true,
          },
        },
        _count: {
          select: {
            children: true, // how many subcategories
            products: true, // how many products
          },
        },
      },
    }),
    prisma.category.count({ where }),
  ]);

  return { categories, total };
};


// GET BY ID

export const getById = async (id: string) => {
  const category = await prisma.category.findUnique({
    where: { id },
    include: {
      parent: {
        select: {
          id: true,
          name: true,
          slug: true,
        },
      },
      children: {
        where: { isActive: true },
        select: {
          id: true,
          name: true,
          slug: true,
          image: true,
          displayOrder: true,
        },
        orderBy: { displayOrder: "asc" },
      },
      _count: {
        select: {
          products: true,
        },
      },
    },
  });

  if (!category) {
    throw new NotFoundError("Category not found");
  }

  return category;
};


// GET BY SLUG

export const getBySlug = async (slug: string) => {
  const category = await prisma.category.findUnique({
    where: { slug },
    include: {
      parent: {
        select: {
          id: true,
          name: true,
          slug: true,
        },
      },
      children: {
        where: { isActive: true },
        select: {
          id: true,
          name: true,
          slug: true,
          image: true,
          displayOrder: true,
        },
        orderBy: { displayOrder: "asc" },
      },
    },
  });

  if (!category) {
    throw new NotFoundError("Category not found");
  }

  return category;
};


// ─────────────────────────────────────────
// CREATE CATEGORY
// ─────────────────────────────────────────
export const create = async (data: CreateCategoryInput) => {

  const existingSlug = await prisma.category.findUnique({
    where: { slug: data.slug },
  });

  if (existingSlug) {
    throw new ConflictError(
      `Slug "${data.slug}" is already taken — please use a different slug`
    );
  }

  const existingName = await prisma.category.findFirst({
    where: {
      name: { equals: data.name, mode: "insensitive" },
    },
  });

  if (existingName) {
    throw new ConflictError(`Category "${data.name}" already exists`);
  }

  if (data.parentId) {
    const parent = await prisma.category.findUnique({
      where: { id: data.parentId },
    });

    if (!parent) {
      throw new NotFoundError("Parent category not found");
    }

    const depth = await getCategoryDepth(data.parentId);
    if (depth >= 3) {
      throw new BadRequestError(
        "Category depth limit reached — maximum 4 levels allowed"
      );
    }
  }

  const category = await prisma.category.create({
    data: {
      name:          data.name,
      slug:          data.slug,
      image:         data.image,
      imagePublicId: data.imagePublicId, // ✅ SAVE publicId
      parentId:      data.parentId,
      displayOrder:  data.displayOrder,
      isActive:      data.isActive,
    },
    include: {
      parent: {
        select: { id: true, name: true, slug: true },
      },
    },
  });

  return category;
};

// UPDATE CATEGORY
export const update = async (id: string, data: UpdateCategoryInput) => {
  const existing = await prisma.category.findUnique({
    where: { id },
  });

  if (!existing) {
    throw new NotFoundError("Category not found");
  }

  if (data.slug && data.slug !== existing.slug) {
    const slugTaken = await prisma.category.findUnique({
      where: { slug: data.slug },
    });

    if (slugTaken) {
      throw new ConflictError(
        `Slug "${data.slug}" is already taken — please use a different slug`,
      );
    }
  }

  if (data.name && data.name !== existing.name) {
    const nameTaken = await prisma.category.findFirst({
      where: {
        name: { equals: data.name, mode: "insensitive" },
        NOT: { id },
      },
    });

    if (nameTaken) {
      throw new ConflictError(`Category "${data.name}" already exists`);
    }
  }

  if (data.parentId !== undefined) {
    if (data.parentId === id) {
      throw new BadRequestError("Category cannot be its own parent");
    }

    if (data.parentId) {
      const parent = await prisma.category.findUnique({
        where: { id: data.parentId },
      });

      if (!parent) {
        throw new NotFoundError("Parent category not found");
      }

      const isCircular = await isCircularReference(id, data.parentId);
      if (isCircular) {
        throw new BadRequestError(
          "Circular reference detected — a category cannot be a descendant of itself",
        );
      }
    }
  }

  // ✅ if image is being replaced — delete old one from cloudinary
  if (data.image && data.image !== existing.image && existing.imagePublicId) {
    await deleteImage(existing.imagePublicId);
  }

  const updated = await prisma.category.update({
    where: { id },
    data: {
      ...(data.name && { name: data.name }),
      ...(data.slug && { slug: data.slug }),
      ...(data.image !== undefined && { image: data.image }),
      ...(data.imagePublicId !== undefined && {
        imagePublicId: data.imagePublicId, // ✅ UPDATE publicId
      }),
      ...(data.parentId !== undefined && { parentId: data.parentId }),
      ...(data.displayOrder !== undefined && {
        displayOrder: data.displayOrder,
      }),
      ...(data.isActive !== undefined && { isActive: data.isActive }),
    },
    include: {
      parent: {
        select: { id: true, name: true, slug: true },
      },
    },
  });

  return updated;
};

// ─────────────────────────────────────────
// DELETE CATEGORY
// ─────────────────────────────────────────
export const remove = async (id: string) => {
  const category = await prisma.category.findUnique({
    where: { id },
    include: {
      _count: {
        select: {
          children: true,
          products: true,
        },
      },
    },
  });

  if (!category) {
    throw new NotFoundError("Category not found");
  }

  if (category._count.children > 0) {
    throw new BadRequestError(
      `Cannot delete — this category has ${category._count.children} subcategories. Delete or reassign them first`
    );
  }

  if (category._count.products > 0) {
    throw new BadRequestError(
      `Cannot delete — this category has ${category._count.products} products. Reassign them first`
    );
  }

  // ✅ delete image from cloudinary before deleting category
  if (category.imagePublicId) {
    await deleteImage(category.imagePublicId);
  }

  await prisma.category.delete({ where: { id } });
};


// GET CATEGORY TREE
// returns full nested tree for navbar

export const getTree = async () => {
  // fetch only top level categories
  // children are nested inside via include
  const tree = await prisma.category.findMany({
    where: {
      parentId: null, // top level only
      isActive: true,
    },
    orderBy: { displayOrder: "asc" },
    include: {
      children: {
        where: { isActive: true },
        orderBy: { displayOrder: "asc" },
        include: {
          children: {
            where: { isActive: true },
            orderBy: { displayOrder: "asc" },
            include: {
              children: {
                where: { isActive: true },
                orderBy: { displayOrder: "asc" },
              },
            },
          },
        },
      },
    },
  });

  return tree;
};


// PRIVATE HELPERS


// get depth of a category by walking up parent chain
type CategoryParent = {
  parentId: string | null;
} | null;
const getCategoryDepth = async (categoryId: string): Promise<number> => {
  let depth = 0;
  let currentId: string | null = categoryId;

  while (currentId) {
    const category:CategoryParent = await prisma.category.findUnique({
      where: { id: currentId },
      select: { parentId: true },
    });

    if (!category?.parentId) break;
    currentId = category.parentId;
    depth++;
  }

  return depth;
};

// check if setting parentId would create circular reference
const isCircularReference = async (
  categoryId: string,
  newParentId: string,
): Promise<boolean> => {
  let currentId: string | null = newParentId;

  while (currentId) {
    if (currentId === categoryId) return true; // circular!

    const category:CategoryParent = await prisma.category.findUnique({
      where: { id: currentId },
      select: { parentId: true },
    });

    currentId = category?.parentId ?? null;
  }

  return false;
};
