// src/modules/order/order.service.ts

import { prisma } from "../../config/db.js";
import { NotFoundError, BadRequestError } from "../../utils/apiError.js";
import {
  deductStock,
  returnStock,
} from "../inventory/inventory.service.js";
import type {
  CreateOrderInput,
  UpdateOrderStatusInput,
  CancelOrderInput,
  GetOrdersInput,
} from "./order.schema.js";

// ─────────────────────────────────────────
// HELPER — BUILD ADDRESS SNAPSHOT
// ─────────────────────────────────────────
const buildAddressSnapshot = async (
  userId: string,
  addressId?: string,
  addressInput?: object,
) => {
  // if address object provided directly — use it
  if (addressInput) return addressInput;

  // if addressId provided — fetch from DB
  if (addressId) {
    const address = await prisma.address.findUnique({
      where: { id: addressId },
    });

    if (address?.userId !== userId) {
      throw new NotFoundError("Address not found");
    }

    return {
      fullName: address.fullName,
      phone: address.phone,
      addressLine1: address.addressLine1,
      addressLine2: address.addressLine2,
      city: address.city,
      state: address.state,
      country: address.country,
      postalCode: address.postalCode,
    };
  }

  throw new BadRequestError("Address is required");
};

// ─────────────────────────────────────────
// HELPER — VALIDATE COUPON
// ─────────────────────────────────────────
const validateCoupon = async (
  code: string,
  userId: string,
  subtotal: number,
) => {
  const coupon = await prisma.coupon.findUnique({
    where: { code: code.toUpperCase() },
  });

  if (!coupon) {
    throw new BadRequestError("Invalid coupon code");
  }

  if (!coupon.isActive) {
    throw new BadRequestError("This coupon is no longer active");
  }

  const now = new Date();
  if (coupon.validFrom > now) {
    throw new BadRequestError("This coupon is not yet active");
  }

  if (coupon.validUntil && coupon.validUntil < now) {
    throw new BadRequestError("This coupon has expired");
  }

  if (coupon.maxUses && coupon.usedCount >= coupon.maxUses) {
    throw new BadRequestError("This coupon has reached its maximum uses");
  }

  if (coupon.minOrderAmount && subtotal < Number(coupon.minOrderAmount)) {
    throw new BadRequestError(
      `Minimum order amount of ${coupon.minOrderAmount} required for this coupon`,
    );
  }

  // check per user usage
  const userUsage = await prisma.couponUsage.count({
    where: { couponId: coupon.id, userId },
  });

  if (userUsage >= coupon.maxUsesPerUser) {
    throw new BadRequestError(
      "You have already used this coupon the maximum number of times",
    );
  }

  return coupon;
};

// ─────────────────────────────────────────
// HELPER — CALCULATE DISCOUNT
// ─────────────────────────────────────────
const calculateDiscount = (
  coupon: {
    discountType: string;
    discountValue: unknown;
    maxDiscountAmount?: unknown;
  },
  subtotal: number,
): number => {
  const value = Number(coupon.discountValue);

  if (coupon.discountType === "FLAT") {
    return Math.min(value, subtotal);
  }

  if (coupon.discountType === "PERCENTAGE") {
    const discount = (subtotal * value) / 100;
    const maxDiscount = coupon.maxDiscountAmount
      ? Number(coupon.maxDiscountAmount)
      : Infinity;
    return Math.min(discount, maxDiscount);
  }

  if (coupon.discountType === "FREE_SHIPPING") {
    return 0; // handled separately in shipping
  }

  return 0;
};

// ─────────────────────────────────────────
// CREATE ORDER
// ─────────────────────────────────────────
export const create = async (userId: string, data: CreateOrderInput) => {
  // ─────────────────────────────────────
  // STEP 1 — get active cart with items
  // ─────────────────────────────────────
  const cart = await prisma.cart.findFirst({
    where: { userId, status: "ACTIVE" },
    include: {
      items: {
        where: { savedForLater: false },
        include: {
          variant: {
            include: {
              product: {
                select: {
                  id: true,
                  name: true,
                  isActive: true,
                  deletedAt: true,
                },
              },
              inventory: true,
            },
          },
        },
      },
    },
  });

  if (!cart || cart.items.length === 0) {
    throw new BadRequestError(
      "Your cart is empty — add items before placing an order",
    );
  }

  // ─────────────────────────────────────
  // STEP 2 — validate all items
  // ─────────────────────────────────────
  for (const item of cart.items) {
    if (
      !item.variant.isActive ||
      !item.variant.product.isActive ||
      item.variant.product.deletedAt
    ) {
      throw new BadRequestError(
        `"${item.variant.product.name}" is no longer available — please remove it from cart`,
      );
    }

    // reserved stock includes this item's reservation
    // so we use quantity directly
    if (item.quantity > (item.variant.inventory?.quantity ?? 0)) {
      throw new BadRequestError(
        `Insufficient stock for "${item.variant.product.name}" — ${item.variant.size} / ${item.variant.color}`,
      );
    }
  }

  // ─────────────────────────────────────
  // STEP 3 — build address snapshots
  // ─────────────────────────────────────
  const shippingAddress = await buildAddressSnapshot(
    userId,
    data.shippingAddressId,
    data.shippingAddress,
  );

  const billingAddress = await buildAddressSnapshot(
    userId,
    data.billingAddressId ?? data.shippingAddressId,
    data.billingAddress ?? data.shippingAddress,
  );

  // ─────────────────────────────────────
  // STEP 4 — calculate pricing
  // ─────────────────────────────────────
  const subtotal = cart.items.reduce((acc, item) => {
    return acc + Number(item.variant.price) * item.quantity;
  }, 0);

  const shippingAmount = subtotal >= 1000 ? 0 : 99;
  // free shipping above 1000 — adjust as needed
  const taxRate = 0.13; // 13% VAT — adjust for your country
  const taxAmount = Number((subtotal * taxRate).toFixed(2));

  let discountAmount = 0;
  let coupon = null;

  // ─────────────────────────────────────
  // STEP 5 — validate and apply coupon
  // ─────────────────────────────────────
  if (data.couponCode) {
    coupon = await validateCoupon(data.couponCode, userId, subtotal);
    discountAmount = calculateDiscount(coupon, subtotal);

    // free shipping coupon
    if (coupon.discountType === "FREE_SHIPPING") {
      // shipping handled separately
    }
  }

  const total = Number(
    (subtotal + taxAmount + shippingAmount - discountAmount).toFixed(2),
  );

  // ─────────────────────────────────────
  // STEP 6 — create order in transaction
  // ─────────────────────────────────────
  const order = await prisma.$transaction(async (tx) => {
    // create order
    const newOrder = await tx.order.create({
      data: {
        userId,
        status: "PENDING",
        shippingAddress,
        billingAddress,
        subtotal,
        discountAmount,
        taxAmount,
        shippingAmount:
          coupon?.discountType === "FREE_SHIPPING" ? 0 : shippingAmount,
        total:
          coupon?.discountType === "FREE_SHIPPING"
            ? Number((total - shippingAmount).toFixed(2))
            : total,
        couponId: coupon?.id,
        couponCode: coupon?.code,
        notes: data.notes,

        // create order items with snapshots
        items: {
          create: cart.items.map((item) => ({
            variantId: item.variantId,
            productName: item.variant.product.name,
            variantSku: item.variant.sku,
            size: item.variant.size,
            color: item.variant.color,
            unitPrice: item.variant.price,
            quantity: item.quantity,
            totalPrice: Number(item.variant.price) * item.quantity,
          })),
        },

        // create payment record
        payment: {
          create: {
            status: "PENDING",
            method: data.paymentMethod,
            amount: total,
            currency: "NPR", // adjust for your currency
          },
        },
      },
      include: {
        items: true,
        payment: true,
      },
    });

    // record coupon usage
    if (coupon) {
      await tx.couponUsage.create({
        data: {
          couponId: coupon.id,
          userId,
          orderId: newOrder.id,
          discountAmount,
        },
      });

      // increment coupon used count
      await tx.coupon.update({
        where: { id: coupon.id },
        data: { usedCount: { increment: 1 } },
      });
    }

    // mark cart as converted
    await tx.cart.update({
      where: { id: cart.id },
      data: { status: "CONVERTED" },
    });

    // create initial status log
    await tx.orderStatusLog.create({
      data: {
        orderId: newOrder.id,
        status: "PENDING",
        note: "Order placed successfully",
      },
    });

    return newOrder;
  });

  // ─────────────────────────────────────
  // STEP 7 — deduct stock for each item
  // outside transaction — inventory has own logic
  // ─────────────────────────────────────
  await Promise.all(
    cart.items.map((item) =>
      deductStock(item.variantId, item.quantity, order.id),
    ),
  );

  return getById(order.id, userId);
};

// ─────────────────────────────────────────
// GET ORDER BY ID
// ─────────────────────────────────────────
export const getById = async (id: string, userId?: string) => {
  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      items: {
        select: {
          id: true,
          productName: true,
          variantSku: true,
          size: true,
          color: true,
          unitPrice: true,
          quantity: true,
          totalPrice: true,
          variant: {
            select: {
              id: true,
              images: {
                where: { isPrimary: true },
                select: { imageUrl: true },
                take: 1,
              },
            },
          },
        },
      },
      payment: true,
      shipment: true,
      statusLogs: {
        orderBy: { createdAt: "asc" },
        include: {
          changedByUser: {
            select: { id: true, name: true },
          },
        },
      },
    },
  });

  if (!order) {
    throw new NotFoundError("Order not found");
  }

  // if userId provided — ensure order belongs to user
  if (userId && order.userId !== userId) {
    throw new NotFoundError("Order not found");
  }

  return order;
};

// ─────────────────────────────────────────
// GET MY ORDERS — customer
// ─────────────────────────────────────────
export const getMyOrders = async (userId: string, filters: GetOrdersInput) => {
  const { page, limit, status, sortOrder } = filters;
  const skip = (page - 1) * limit;

  const where = {
    userId,
    ...(status && { status }),
  };

  const [orders, total] = await Promise.all([
    prisma.order.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: sortOrder },
      select: {
        id: true,
        status: true,
        subtotal: true,
        discountAmount: true,
        total: true,
        createdAt: true,
        couponCode: true,
        items: {
          select: {
            id: true,
            productName: true,
            variantSku: true,
            size: true,
            color: true,
            unitPrice: true,
            quantity: true,
            totalPrice: true,
          },
        },
        payment: {
          select: {
            status: true,
            method: true,
            paidAt: true,
          },
        },
        shipment: {
          select: {
            status: true,
            trackingNumber: true,
            carrier: true,
            estimatedDelivery: true,
          },
        },
      },
    }),
    prisma.order.count({ where }),
  ]);

  const totalPages = Math.ceil(total / limit);

  return {
    orders,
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
// GET ALL ORDERS — admin
// ─────────────────────────────────────────
export const getAllOrders = async (filters: GetOrdersInput) => {
  const { page, limit, status, sortOrder } = filters;
  const skip = (page - 1) * limit;

  const where = {
    ...(status && { status }),
  };

  const [orders, total] = await Promise.all([
    prisma.order.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: sortOrder },
      select: {
        id: true,
        status: true,
        subtotal: true,
        discountAmount: true,
        taxAmount: true,
        shippingAmount: true,
        total: true,
        createdAt: true,
        couponCode: true,
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        items: {
          select: {
            productName: true,
            quantity: true,
            totalPrice: true,
          },
        },
        payment: {
          select: {
            status: true,
            method: true,
            paidAt: true,
          },
        },
        shipment: {
          select: {
            status: true,
            trackingNumber: true,
          },
        },
        _count: {
          select: { items: true },
        },
      },
    }),
    prisma.order.count({ where }),
  ]);

  const totalPages = Math.ceil(total / limit);

  return {
    orders,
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
// UPDATE ORDER STATUS — admin
// ─────────────────────────────────────────
export const updateStatus = async (
  id: string,
  data: UpdateOrderStatusInput,
  adminId: string,
) => {
  const order = await prisma.order.findUnique({
    where: { id },
  });

  if (!order) {
    throw new NotFoundError("Order not found");
  }

  // validate status transition
  const validTransitions: Record<string, string[]> = {
    PENDING: ["CONFIRMED", "CANCELLED"],
    CONFIRMED: ["PROCESSING", "CANCELLED"],
    PROCESSING: ["SHIPPED", "CANCELLED"],
    SHIPPED: ["DELIVERED"],
    DELIVERED: ["RETURNED"],
    RETURNED: ["REFUNDED"],
    CANCELLED: [],
    REFUNDED: [],
  };

  const allowed = validTransitions[order.status] ?? [];

  if (!allowed.includes(data.status)) {
    throw new BadRequestError(
      `Cannot transition order from ${order.status} to ${data.status}`,
    );
  }

  const updated = await prisma.$transaction(async (tx) => {
    // update order status
    const updatedOrder = await tx.order.update({
      where: { id },
      data: { status: data.status },
    });

    // log status change
    await tx.orderStatusLog.create({
      data: {
        orderId: id,
        status: data.status,
        note: data.note,
        changedBy: adminId,
      },
    });

    return updatedOrder;
  });

  return updated;
};

// ─────────────────────────────────────────
// CANCEL ORDER — customer
// ─────────────────────────────────────────
export const cancelOrder = async (
  id: string,
  userId: string,
  data: CancelOrderInput,
) => {
  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      items: true,
      payment: true,
    },
  });

  if (!order) {
    throw new NotFoundError("Order not found");
  }

  if (order.userId !== userId) {
    throw new NotFoundError("Order not found");
  }

  // only allow cancellation of pending or confirmed orders
  if (!["PENDING", "CONFIRMED"].includes(order.status)) {
    throw new BadRequestError(
      `Order cannot be cancelled — current status is ${order.status}`,
    );
  }

  await prisma.$transaction(async (tx) => {
    // update status
    await tx.order.update({
      where: { id },
      data: { status: "CANCELLED" },
    });

    // log cancellation
    await tx.orderStatusLog.create({
      data: {
        orderId: id,
        status: "CANCELLED",
        note: `Customer cancelled: ${data.reason}`,
      },
    });
  });

  // return stock for each item
  await Promise.all(
    order.items.map((item) => returnStock(item.variantId, item.quantity, id)),
  );

  return getById(id, userId);
};
