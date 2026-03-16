// src/modules/variant/variant.service.ts

import { prisma } from "../../config/db.js";
import {
  NotFoundError,
  ConflictError,
  BadRequestError,
} from "../../utils/apiError.js";
import { deleteMultipleImages } from "../../lib/cloudinary.js";
import type {
  CreateVariantInput,
  UpdateVariantInput,
  GetVariantsByProductInput,
} from "./variant.schema.js";

// ─────────────────────────────────────────
// GET ALL VARIANTS BY PRODUCT
// ─────────────────────────────────────────
export const getByProduct = async (
  productId: string,
  filters: GetVariantsByProductInput
) => {
  // check product exists
  const product = await prisma.product.findUnique({
    where: { id: productId, deletedAt: null },
  });

  if (!product) {
    throw new NotFoundError("Product not found");
  }

  const variants = await prisma.productVariant.findMany({
    where: {
      productId,
      ...(filters.isActive !== undefined && {
        isActive: filters.isActive,
      }),
    },
    orderBy: { displayOrder: "asc" },
    include: {
      inventory: {
        select: {
          quantity: true,
          reservedQuantity: true,
          lowStockThreshold: true,
        },
      },
      images: {
        select: {
          id: true,
          imageUrl: true,
          altText: true,
          isPrimary: true,
          displayOrder: true,
        },
        orderBy: { displayOrder: "asc" },
      },
    },
  });

  return variants;
};

// ─────────────────────────────────────────
// GET BY ID
// ─────────────────────────────────────────
export const getById = async (id: string) => {
  const variant = await prisma.productVariant.findUnique({
    where: { id },
    include: {
      product: {
        select: {
          id: true,
          name: true,
          slug: true,
        },
      },
      inventory: {
        select: {
          quantity: true,
          reservedQuantity: true,
          lowStockThreshold: true,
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
        },
      },
    },
  });

  if (!variant) {
    throw new NotFoundError("Variant not found");
  }

  return variant;
};

// ─────────────────────────────────────────
// CREATE VARIANT
// ─────────────────────────────────────────
export const create = async (data: CreateVariantInput) => {

  // verify product exists
  const product = await prisma.product.findUnique({
    where: { id: data.productId, deletedAt: null },
  });

  if (!product) {
    throw new NotFoundError("Product not found");
  }

  // check SKU is unique across all variants
  const existingSku = await prisma.productVariant.findUnique({
    where: { sku: data.sku },
  });

  if (existingSku) {
    throw new ConflictError(
      `SKU "${data.sku}" already exists — please use a unique SKU`
    );
  }

  // check size + color combo not duplicate for same product
  const existingCombo = await prisma.productVariant.findFirst({
    where: {
      productId: data.productId,
      size:      data.size,
      color:     data.color,
    },
  });

  if (existingCombo) {
    throw new ConflictError(
      `A variant with size "${data.size}" and color "${data.color}" already exists for this product`
    );
  }

  // create variant with inventory in one transaction
  const variant = await prisma.$transaction(async (tx) => {
    // create variant
    const newVariant = await tx.productVariant.create({
      data: {
        productId:      data.productId,
        sku:            data.sku,
        size:           data.size,
        color:          data.color,
        colorHex:       data.colorHex,
        price:          data.price,
        compareAtPrice: data.compareAtPrice,
        weight:         data.weight,
        isActive:       data.isActive,
        displayOrder:   data.displayOrder,
      },
    });

    // auto create inventory record for this variant
    // every variant must have inventory
    await tx.inventory.create({
      data: {
        variantId:         newVariant.id,
        quantity:          0,  // starts at 0 — admin restocks separately
        reservedQuantity:  0,
        lowStockThreshold: 5,  // default threshold
      },
    });

    return newVariant;
  });

  // fetch complete variant with relations
  return getById(variant.id);
};

// ─────────────────────────────────────────
// UPDATE VARIANT
// ─────────────────────────────────────────
export const update = async (id: string, data: UpdateVariantInput) => {

  // check variant exists
  const existing = await prisma.productVariant.findUnique({
    where: { id },
  });

  if (!existing) {
    throw new NotFoundError("Variant not found");
  }

  // check SKU not taken by another variant
  if (data.sku && data.sku !== existing.sku) {
    const skuTaken = await prisma.productVariant.findUnique({
      where: { sku: data.sku },
    });

    if (skuTaken) {
      throw new ConflictError(
        `SKU "${data.sku}" already exists — please use a unique SKU`
      );
    }
  }

  // check size + color combo not duplicate
  if (
    (data.size && data.size !== existing.size) ||
    (data.color && data.color !== existing.color)
  ) {
    const newSize  = data.size  ?? existing.size;
    const newColor = data.color ?? existing.color;

    const comboDuplicate = await prisma.productVariant.findFirst({
      where: {
        productId: existing.productId,
        size:      newSize,
        color:     newColor,
        NOT: { id }, // exclude current variant
      },
    });

    if (comboDuplicate) {
      throw new ConflictError(
        `A variant with size "${newSize}" and color "${newColor}" already exists for this product`
      );
    }
  }

  const variant = await prisma.productVariant.update({
    where: { id },
    data: {
      ...(data.sku && { sku: data.sku }),
      ...(data.size && { size: data.size }),
      ...(data.color && { color: data.color }),
      ...(data.colorHex !== undefined && { colorHex: data.colorHex }),
      ...(data.price && { price: data.price }),
      ...(data.compareAtPrice !== undefined && {
        compareAtPrice: data.compareAtPrice,
      }),
      ...(data.weight !== undefined && { weight: data.weight }),
      ...(data.isActive !== undefined && { isActive: data.isActive }),
      ...(data.displayOrder !== undefined && {
        displayOrder: data.displayOrder,
      }),
    },
    include: {
      inventory: {
        select: {
          quantity: true,
          reservedQuantity: true,
          lowStockThreshold: true,
        },
      },
      images: {
        select: {
          id: true,
          imageUrl: true,
          altText: true,
          isPrimary: true,
        },
      },
    },
  });

  return variant;
};

// ─────────────────────────────────────────
// DELETE VARIANT
// ─────────────────────────────────────────
export const remove = async (id: string) => {
  const variant = await prisma.productVariant.findUnique({
    where: { id },
    include: {
      images: {
        select: { publicId: true },
      },
      inventory: {
        select: { quantity: true },
      },
      _count: {
        select: { orderItems: true },
      },
    },
  });

  if (!variant) {
    throw new NotFoundError("Variant not found");
  }

  // prevent deleting variant that has orders
  if (variant._count.orderItems > 0) {
    throw new BadRequestError(
      `Cannot delete — this variant has ${variant._count.orderItems} orders. Deactivate it instead`
    );
  }

  // prevent deleting if stock exists
  if (variant.inventory && variant.inventory.quantity > 0) {
    throw new BadRequestError(
      `Cannot delete — this variant has ${variant.inventory.quantity} items in stock. Clear stock first`
    );
  }

  // delete variant images from cloudinary
  const publicIds = variant.images
    .map((img) => img.publicId)
    .filter((publicId): publicId is string => publicId !== null);

  if (publicIds.length > 0) {
    await deleteMultipleImages(publicIds);
  }

  // delete variant — inventory deleted automatically via cascade
  await prisma.productVariant.delete({ where: { id } });
};

// ─────────────────────────────────────────
// GET AVAILABLE STOCK
// available = quantity - reservedQuantity
// ─────────────────────────────────────────
export const getAvailableStock = async (id: string): Promise<number> => {
  const inventory = await prisma.inventory.findUnique({
    where: { variantId: id },
    select: {
      quantity: true,
      reservedQuantity: true,
    },
  });

  if (!inventory) return 0;

  return Math.max(0, inventory.quantity - inventory.reservedQuantity);
};