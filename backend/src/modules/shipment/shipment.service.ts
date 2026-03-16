// src/modules/shipment/shipment.service.ts

import { prisma } from "../../config/db.js";
import {
  NotFoundError,
  BadRequestError,
  ConflictError,
} from "../../utils/apiError.js";
import { sendShipmentEmail } from "../../lib/mailer.js";
import type {
  CreateShipmentInput,
  UpdateShipmentInput,
  GetShipmentsInput,
} from "./shipment.schema.js";
import {
  ShipmentStatus,
  OrderStatus,
} from "../../../generated/prisma/client.js";

// ─────────────────────────────────────────
// GET SHIPMENT BY ORDER ID
// ─────────────────────────────────────────
export const getByOrderId = async (orderId: string, userId?: string) => {
  const shipment = await prisma.shipment.findUnique({
    where: { orderId },
    include: {
      order: {
        select: {
          id: true,
          status: true,
          userId: true,
          user: {
            select: {
              name: true,
              email: true,
            },
          },
        },
      },
    },
  });

  if (!shipment) {
    throw new NotFoundError("Shipment not found for this order");
  }

  // if userId provided — ensure shipment belongs to user
  if (userId && shipment.order.userId !== userId) {
    throw new NotFoundError("Shipment not found");
  }

  return shipment;
};

// ─────────────────────────────────────────
// GET ALL SHIPMENTS — admin
// ─────────────────────────────────────────
export const getAll = async (filters: GetShipmentsInput) => {
  const { page, limit, status, carrier } = filters;
  const skip = (page - 1) * limit;

  const where = {
    ...(status && { status }),
    ...(carrier && {
      carrier: {
        contains: carrier,
        mode: "insensitive" as const,
      },
    }),
  };

  const [shipments, total] = await Promise.all([
    prisma.shipment.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: "desc" },
      include: {
        order: {
          select: {
            id: true,
            status: true,
            total: true,
            user: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
          },
        },
      },
    }),
    prisma.shipment.count({ where }),
  ]);

  const totalPages = Math.ceil(total / limit);

  return {
    shipments,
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
// CREATE SHIPMENT — admin
// called when order is ready to ship
// ─────────────────────────────────────────
export const create = async (
  orderId: string,
  data: CreateShipmentInput,
  adminId: string,
) => {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      shipment: true,
      user: {
        select: {
          name: true,
          email: true,
        },
      },
    },
  });

  if (!order) {
    throw new NotFoundError("Order not found");
  }

  if (!["CONFIRMED", "PROCESSING"].includes(order.status)) {
    throw new BadRequestError(
      `Cannot create shipment — order status is ${order.status}`,
    );
  }

  if (order.shipment) {
    throw new ConflictError(
      "Shipment already exists for this order — update it instead",
    );
  }

  const existingTracking = await prisma.shipment.findUnique({
    where: { trackingNumber: data.trackingNumber },
  });

  if (existingTracking) {
    throw new ConflictError(
      `Tracking number "${data.trackingNumber}" already exists`,
    );
  }

  const shipment = await prisma.$transaction(async (tx) => {
    const newShipment = await tx.shipment.create({
      data: {
        orderId,
        status: ShipmentStatus.PREPARING, // ✅ enum
        carrier: data.carrier,
        trackingNumber: data.trackingNumber,
        trackingUrl: data.trackingUrl,
        estimatedDelivery: data.estimatedDelivery,
      },
    });

    await tx.order.update({
      where: { id: orderId },
      data: { status: OrderStatus.PROCESSING }, // ✅ enum
    });

    await tx.orderStatusLog.create({
      data: {
        orderId,
        status: OrderStatus.PROCESSING, // ✅ enum
        note: `Shipment created — Carrier: ${data.carrier}, Tracking: ${data.trackingNumber}`,
        changedBy: adminId,
      },
    });

    return newShipment;
  });

  await sendShipmentEmail(order.user.email, order.user.name, {
    orderId,
    carrier: data.carrier,
    trackingNumber: data.trackingNumber,
    trackingUrl: data.trackingUrl,
    estimatedDelivery: data.estimatedDelivery,
    status: ShipmentStatus.PREPARING,
  });

  return shipment;
};

// ─────────────────────────────────────────
// UPDATE SHIPMENT STATUS — admin
// ─────────────────────────────────────────
export const updateStatus = async (
  orderId: string,
  data: UpdateShipmentInput,
  adminId: string,
) => {
  const shipment = await prisma.shipment.findUnique({
    where: { orderId },
    include: {
      order: {
        select: {
          status: true,
          user: {
            select: {
              name: true,
              email: true,
            },
          },
        },
      },
    },
  });

  if (!shipment) {
    throw new NotFoundError("Shipment not found for this order");
  }

  // validate status transition
  const validTransitions: Record<string, ShipmentStatus[]> = {
    PREPARING: [ShipmentStatus.SHIPPED],
    SHIPPED: [ShipmentStatus.IN_TRANSIT],
    IN_TRANSIT: [ShipmentStatus.OUT_FOR_DELIVERY],
    OUT_FOR_DELIVERY: [ShipmentStatus.DELIVERED, ShipmentStatus.RETURNED],
    DELIVERED: [],
    RETURNED: [],
  };

  const allowed = validTransitions[shipment.status] ?? [];

  if (!allowed.includes(data.status as ShipmentStatus)) {
    throw new BadRequestError(
      `Cannot update shipment from ${shipment.status} to ${data.status}`,
    );
  }

  // ✅ cast status to ShipmentStatus enum
    const newStatus = data.status as ShipmentStatus;

  // build update data with correct types
  const updateData: {
    status: ShipmentStatus;
    trackingNumber?: string;
    trackingUrl?: string;
    estimatedDelivery?: Date;
    shippedAt?: Date;
    deliveredAt?: Date;
  } = {
    status: newStatus, // ✅ typed as ShipmentStatus
    ...(data.trackingNumber && {
      trackingNumber: data.trackingNumber,
    }),
    ...(data.trackingUrl && {
      trackingUrl: data.trackingUrl,
    }),
    ...(data.estimatedDelivery && {
      estimatedDelivery: data.estimatedDelivery,
    }),
  };

  // set timestamps based on status
  if (newStatus === ShipmentStatus.SHIPPED) {
    updateData.shippedAt = new Date();
  }

  if (newStatus === ShipmentStatus.DELIVERED) {
    updateData.deliveredAt = new Date();
  }

  // map shipment status to order status
  const orderStatusMap: Partial<Record<ShipmentStatus, OrderStatus>> = {
    [ShipmentStatus.SHIPPED]: OrderStatus.SHIPPED,
    [ShipmentStatus.IN_TRANSIT]: OrderStatus.SHIPPED,
    [ShipmentStatus.OUT_FOR_DELIVERY]: OrderStatus.SHIPPED,
    [ShipmentStatus.DELIVERED]: OrderStatus.DELIVERED,
    [ShipmentStatus.RETURNED]: OrderStatus.RETURNED,
  };

  const newOrderStatus = orderStatusMap[newStatus];

  // update shipment and order in transaction
  const updated = await prisma.$transaction(async (tx) => {
    // update shipment
    const updatedShipment = await tx.shipment.update({
      where: { orderId },
      data: updateData,
    });

    // update order status if mapping exists
    if (newOrderStatus) {
      await tx.order.update({
        where: { id: orderId },
        data: { status: newOrderStatus },
      });

      await tx.orderStatusLog.create({
        data: {
          orderId,
          status: newOrderStatus,
          note: data.note || `Shipment status updated to ${newStatus}`,
          changedBy: adminId,
        },
      });
    }

    return updatedShipment;
  });

  // send email on key status changes
  if (
    (["SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED"] as ShipmentStatus[]).includes(
      newStatus,
    )
  ) {
    await sendShipmentEmail(
      shipment.order.user.email,
      shipment.order.user.name,
      {
        orderId,
        carrier: shipment.carrier ?? "",
        trackingNumber: updated.trackingNumber ?? "",
        trackingUrl: updated.trackingUrl ?? undefined,
        estimatedDelivery: updated.estimatedDelivery ?? undefined,
        status: newStatus,
      },
    );
  }

  return updated;
};

// ─────────────────────────────────────────
// GET DELIVERY STATS — admin dashboard
// ─────────────────────────────────────────
export const getDeliveryStats = async () => {
  const [
    total,
    preparing,
    shipped,
    inTransit,
    outForDelivery,
    delivered,
    returned,
  ] = await Promise.all([
    prisma.shipment.count(),
    prisma.shipment.count({ where: { status: "PREPARING" } }),
    prisma.shipment.count({ where: { status: "SHIPPED" } }),
    prisma.shipment.count({ where: { status: "IN_TRANSIT" } }),
    prisma.shipment.count({
      where: { status: "OUT_FOR_DELIVERY" },
    }),
    prisma.shipment.count({ where: { status: "DELIVERED" } }),
    prisma.shipment.count({ where: { status: "RETURNED" } }),
  ]);

  // calculate average delivery time
  const deliveredShipments = await prisma.shipment.findMany({
    where: {
      status: "DELIVERED",
      shippedAt: { not: null },
      deliveredAt: { not: null },
    },
    select: {
      shippedAt: true,
      deliveredAt: true,
    },
    take: 100, // last 100 deliveries
  });

  let avgDeliveryDays = 0;

  if (deliveredShipments.length > 0) {
    const totalDays = deliveredShipments.reduce((acc, s) => {
      if (s.shippedAt && s.deliveredAt) {
        const days =
          (s.deliveredAt.getTime() - s.shippedAt.getTime()) /
          (1000 * 60 * 60 * 24);
        return acc + days;
      }
      return acc;
    }, 0);

    avgDeliveryDays = Number(
      (totalDays / deliveredShipments.length).toFixed(1),
    );
  }

  return {
    total,
    byStatus: {
      preparing: preparing,
      shipped: shipped,
      inTransit: inTransit,
      outForDelivery: outForDelivery,
      delivered: delivered,
      returned: returned,
    },
    deliveryRate:
      total > 0 ? Number(((delivered / total) * 100).toFixed(1)) : 0,
    returnRate: total > 0 ? Number(((returned / total) * 100).toFixed(1)) : 0,
    avgDeliveryDays,
  };
};
