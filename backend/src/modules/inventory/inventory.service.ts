// src/modules/inventory/inventory.service.ts

import { prisma } from "../../config/db.js";
import { NotFoundError, BadRequestError } from "../../utils/apiError.js";
import type {
  RestockInput,
  UpdateThresholdInput,
  ManualAdjustmentInput,
  GetLogsInput,
  GetLowStockInput,
} from "./inventory.schema.js";

// ─────────────────────────────────────────
// GET INVENTORY BY VARIANT
// ─────────────────────────────────────────
export const getByVariant = async (variantId: string) => {
  const inventory = await prisma.inventory.findUnique({
    where: { variantId },
    include: {
      variant: {
        select: {
          id: true,
          sku: true,
          size: true,
          color: true,
          product: {
            select: {
              id: true,
              name: true,
              slug: true,
            },
          },
        },
      },
    },
  });

  if (!inventory) {
    throw new NotFoundError("Inventory not found for this variant");
  }

  // calculate available stock
  const availableStock = Math.max(
    0,
    inventory.quantity - inventory.reservedQuantity,
  );

  return {
    ...inventory,
    availableStock,
    isLowStock: availableStock <= inventory.lowStockThreshold,
    isOutOfStock: availableStock === 0,
  };
};

// ─────────────────────────────────────────
// RESTOCK
// admin adds stock for a variant
// ─────────────────────────────────────────
export const restock = async (
  variantId: string,
  data: RestockInput,
  adminId: string,
) => {
  // check variant exists
  const variant = await prisma.productVariant.findUnique({
    where: { id: variantId },
  });

  if (!variant) {
    throw new NotFoundError("Variant not found");
  }

  // get current inventory
  const inventory = await prisma.inventory.findUnique({
    where: { variantId },
  });

  if (!inventory) {
    throw new NotFoundError("Inventory not found for this variant");
  }

  const quantityBefore = inventory.quantity;
  const quantityAfter = quantityBefore + data.quantity;

  // update inventory and create log in one transaction
  const updated = await prisma.$transaction(async (tx) => {
    // update stock
    const updatedInventory = await tx.inventory.update({
      where: { variantId },
      data: { quantity: quantityAfter },
    });

    // log the change
    await tx.inventoryLog.create({
      data: {
        inventoryId: inventory.id,
        changeType: "RESTOCK",
        quantityBefore,
        quantityChange: data.quantity,
        quantityAfter,
        note: data.note || `Restocked ${data.quantity} units`,
        performedBy: adminId,
      },
    });

    return updatedInventory;
  });

  return {
    ...updated,
    availableStock: Math.max(0, updated.quantity - updated.reservedQuantity),
  };
};

// ─────────────────────────────────────────
// MANUAL ADJUSTMENT
// admin corrects stock count
// ─────────────────────────────────────────
export const manualAdjustment = async (
  variantId: string,
  data: ManualAdjustmentInput,
  adminId: string,
) => {
  const inventory = await prisma.inventory.findUnique({
    where: { variantId },
  });

  if (!inventory) {
    throw new NotFoundError("Inventory not found for this variant");
  }

  const quantityBefore = inventory.quantity;
  const quantityAfter = quantityBefore + data.quantity;

  // prevent negative stock
  if (quantityAfter < 0) {
    throw new BadRequestError(
      `Cannot reduce stock by ${Math.abs(data.quantity)} — only ${quantityBefore} units available`,
    );
  }

  const updated = await prisma.$transaction(async (tx) => {
    const updatedInventory = await tx.inventory.update({
      where: { variantId },
      data: { quantity: quantityAfter },
    });

    await tx.inventoryLog.create({
      data: {
        inventoryId: inventory.id,
        changeType: "MANUAL_ADJUSTMENT",
        quantityBefore,
        quantityChange: data.quantity,
        quantityAfter,
        note: data.note,
        performedBy: adminId,
      },
    });

    return updatedInventory;
  });

  return {
    ...updated,
    availableStock: Math.max(0, updated.quantity - updated.reservedQuantity),
  };
};

// ─────────────────────────────────────────
// MARK DAMAGED
// admin marks stock as damaged
// ─────────────────────────────────────────
export const markDamaged = async (
  variantId: string,
  quantity: number,
  note: string,
  adminId: string,
) => {
  const inventory = await prisma.inventory.findUnique({
    where: { variantId },
  });

  if (!inventory) {
    throw new NotFoundError("Inventory not found");
  }

  if (quantity > inventory.quantity) {
    throw new BadRequestError(
      `Cannot mark ${quantity} units as damaged — only ${inventory.quantity} in stock`,
    );
  }

  const quantityBefore = inventory.quantity;
  const quantityAfter = quantityBefore - quantity;

  const updated = await prisma.$transaction(async (tx) => {
    const updatedInventory = await tx.inventory.update({
      where: { variantId },
      data: { quantity: quantityAfter },
    });

    await tx.inventoryLog.create({
      data: {
        inventoryId: inventory.id,
        changeType: "DAMAGED",
        quantityBefore,
        quantityChange: -quantity,
        quantityAfter,
        note: note || `${quantity} units marked as damaged`,
        performedBy: adminId,
      },
    });

    return updatedInventory;
  });

  return {
    ...updated,
    availableStock: Math.max(0, updated.quantity - updated.reservedQuantity),
  };
};

// ─────────────────────────────────────────
// UPDATE LOW STOCK THRESHOLD
// ─────────────────────────────────────────
export const updateThreshold = async (
  variantId: string,
  data: UpdateThresholdInput,
) => {
  const inventory = await prisma.inventory.findUnique({
    where: { variantId },
  });

  if (!inventory) {
    throw new NotFoundError("Inventory not found for this variant");
  }

  const updated = await prisma.inventory.update({
    where: { variantId },
    data: { lowStockThreshold: data.lowStockThreshold },
  });

  return updated;
};

// ─────────────────────────────────────────
// GET INVENTORY LOGS
// full history of stock changes
// ─────────────────────────────────────────
export const getLogs = async (variantId: string, filters: GetLogsInput) => {
  const { page, limit, changeType } = filters;
  const skip = (page - 1) * limit;

  // verify inventory exists
  const inventory = await prisma.inventory.findUnique({
    where: { variantId },
    select: { id: true },
  });

  if (!inventory) {
    throw new NotFoundError("Inventory not found for this variant");
  }

  const where = {
    inventoryId: inventory.id,
    ...(changeType && { changeType }),
  };

  const [logs, total] = await Promise.all([
    prisma.inventoryLog.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: "desc" },
      include: {
        performer: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    }),
    prisma.inventoryLog.count({ where }),
  ]);

  const totalPages = Math.ceil(total / limit);

  return {
    logs,
    meta: {
      total,
      page,
      limit,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    },
  };
};

// ─────────────────────────────────────────
// GET LOW STOCK REPORT
// shows all variants below threshold
// ─────────────────────────────────────────
export const getLowStock = async (filters: GetLowStockInput) => {
  const { page, limit } = filters;
  const skip = (page - 1) * limit;

  // find all inventory where available stock
  // is below or equal to lowStockThreshold
  const [inventories, total] = await Promise.all([
    prisma.inventory.findMany({
      skip,
      take: limit,
      where: {
        // this is a raw comparison
        // available = quantity - reservedQuantity
        // we check quantity - reservedQuantity <= lowStockThreshold
        AND: [
          {
            variant: {
              isActive: true,
            },
          },
        ],
      },
      orderBy: { quantity: "asc" }, // lowest stock first
      include: {
        variant: {
          select: {
            id: true,
            sku: true,
            size: true,
            color: true,
            isActive: true,
            product: {
              select: {
                id: true,
                name: true,
                slug: true,
              },
            },
          },
        },
      },
    }),
    prisma.inventory.count(),
  ]);

  // filter in memory — available <= threshold
  const lowStockItems = inventories.filter(
    (inv) => inv.quantity - inv.reservedQuantity <= inv.lowStockThreshold,
  );

  return {
    items: lowStockItems.map((inv) => ({
      ...inv,
      availableStock: inv.quantity - inv.reservedQuantity,
      isOutOfStock: inv.quantity - inv.reservedQuantity === 0,
    })),
    meta: {
      total: lowStockItems.length,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      hasNextPage: page < Math.ceil(total / limit),
      hasPrevPage: page > 1,
    },
  };
};

// ─────────────────────────────────────────
// RESERVE STOCK
// called when item added to cart
// ─────────────────────────────────────────
export const reserveStock = async (variantId: string, quantity: number) => {
  const inventory = await prisma.inventory.findUnique({
    where: { variantId },
  });

  if (!inventory) {
    throw new NotFoundError("Inventory not found");
  }

  const availableStock = inventory.quantity - inventory.reservedQuantity;

  if (availableStock < quantity) {
    throw new BadRequestError(
      availableStock === 0
        ? "This item is out of stock"
        : `Only ${availableStock} units available`,
    );
  }

  await prisma.inventory.update({
    where: { variantId },
    data: {
      reservedQuantity: {
        increment: quantity,
      },
    },
  });
};

// ─────────────────────────────────────────
// RELEASE RESERVED STOCK
// called when cart item removed or cart abandoned
// ─────────────────────────────────────────
export const releaseReservedStock = async (
  variantId: string,
  quantity: number,
) => {
  const inventory = await prisma.inventory.findUnique({
    where: { variantId },
  });

  if (!inventory) return; // silently fail — inventory may not exist

  await prisma.inventory.update({
    where: { variantId },
    data: {
      reservedQuantity: {
        decrement: Math.min(quantity, inventory.reservedQuantity),
      },
    },
  });
};

// ─────────────────────────────────────────
// DEDUCT STOCK ON ORDER
// called when payment is successful
// ─────────────────────────────────────────
export const deductStock = async (
  variantId: string,
  quantity: number,
  orderId: string,
) => {
  const inventory = await prisma.inventory.findUnique({
    where: { variantId },
  });

  if (!inventory) {
    throw new NotFoundError("Inventory not found");
  }

  const quantityBefore = inventory.quantity;
  const quantityAfter = quantityBefore - quantity;

  if (quantityAfter < 0) {
    throw new BadRequestError("Insufficient stock to complete order");
  }

  await prisma.$transaction(async (tx) => {
    // deduct quantity AND release reservation
    await tx.inventory.update({
      where: { variantId },
      data: {
        quantity: quantityAfter,
        reservedQuantity: {
          decrement: Math.min(quantity, inventory.reservedQuantity),
        },
      },
    });

    // log the sale
    await tx.inventoryLog.create({
      data: {
        inventoryId: inventory.id,
        changeType: "SOLD",
        quantityBefore,
        quantityChange: -quantity,
        quantityAfter,
        referenceId: orderId,
        note: `Sold ${quantity} units — Order ${orderId}`,
      },
    });
  });
};

// ─────────────────────────────────────────
// RETURN STOCK
// called when order is returned
// ─────────────────────────────────────────
export const returnStock = async (
  variantId: string,
  quantity: number,
  orderId: string,
) => {
  const inventory = await prisma.inventory.findUnique({
    where: { variantId },
  });

  if (!inventory) {
    throw new NotFoundError("Inventory not found");
  }

  const quantityBefore = inventory.quantity;
  const quantityAfter = quantityBefore + quantity;

  await prisma.$transaction(async (tx) => {
    await tx.inventory.update({
      where: { variantId },
      data: { quantity: quantityAfter },
    });

    await tx.inventoryLog.create({
      data: {
        inventoryId: inventory.id,
        changeType: "RETURNED",
        quantityBefore,
        quantityChange: quantity,
        quantityAfter,
        referenceId: orderId,
        note: `Returned ${quantity} units — Order ${orderId}`,
      },
    });
  });
};
