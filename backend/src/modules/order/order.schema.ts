// src/modules/order/order.schema.ts

import { z } from "zod";

// ─────────────────────────────────────────
// ADDRESS SNAPSHOT SCHEMA
// stored as JSON in order — not linked to address table
// ─────────────────────────────────────────
const addressSnapshotSchema = z.object({
  fullName: z.string().min(2).max(100).trim(),
  phone: z.string().regex(/^\+?[1-9]\d{9,14}$/),
  addressLine1: z.string().min(5).max(200).trim(),
  addressLine2: z.string().max(200).trim().optional(),
  city: z.string().min(2).max(100).trim(),
  state: z.string().min(2).max(100).trim(),
  country: z.string().min(2).max(100).trim(),
  postalCode: z.string().min(4).max(20).trim(),
});

// ─────────────────────────────────────────
// CREATE ORDER
// ─────────────────────────────────────────
export const createOrderSchema = z.object({
  body: z
    .object({
      shippingAddressId: z
        .uuid("Shipping address ID must be a valid UUID")
        .optional(),
      shippingAddress: addressSnapshotSchema.optional(),
      billingAddressId: z
        .uuid("Billing address ID must be a valid UUID")
        .optional(),
      billingAddress: addressSnapshotSchema.optional(),
      couponCode: z.string().trim().optional(),
      notes: z.string().max(500).trim().optional(),
      paymentMethod: z.enum(
        ["CARD", "UPI", "NET_BANKING", "CASH_ON_DELIVERY", "WALLET"],
        { error: "Invalid payment method" },
      ),
    })
    // must provide either addressId or address object
    .refine((data) => data.shippingAddressId || data.shippingAddress, {
      message: "Shipping address is required",
      path: ["shippingAddress"],
    }),
});

// ─────────────────────────────────────────
// UPDATE ORDER STATUS — admin
// ─────────────────────────────────────────
export const updateOrderStatusSchema = z.object({
  params: z.object({
    id: z.uuid("Order ID must be a valid UUID"),
  }),
  body: z.object({
    status: z.enum(
      [
        "CONFIRMED",
        "PROCESSING",
        "SHIPPED",
        "DELIVERED",
        "CANCELLED",
        "RETURNED",
        "REFUNDED",
      ],
      { error: "Invalid order status" },
    ),
    note: z.string().max(500).trim().optional(),
  }),
});

// ─────────────────────────────────────────
// CANCEL ORDER — customer
// ─────────────────────────────────────────
export const cancelOrderSchema = z.object({
  params: z.object({
    id: z.uuid("Order ID must be a valid UUID"),
  }),
  body: z.object({
    reason: z
      .string({ error: "Cancellation reason is required" })
      .min(10, "Please provide a reason of at least 10 characters")
      .max(500)
      .trim(),
  }),
});

// ─────────────────────────────────────────
// GET ORDERS — filters
// ─────────────────────────────────────────
export const getOrdersSchema = z.object({
  query: z.object({
    page: z
      .string()
      .optional()
      .transform((val) => (val ? Number.parseInt(val, 10) : 1))
      .pipe(z.number().int().min(1)),

    limit: z
      .string()
      .optional()
      .transform((val) => (val ? Number.parseInt(val, 10) : 10))
      .pipe(z.number().int().min(1).max(100)),

    status: z
      .enum([
        "PENDING",
        "CONFIRMED",
        "PROCESSING",
        "SHIPPED",
        "DELIVERED",
        "CANCELLED",
        "RETURNED",
        "REFUNDED",
      ])
      .optional(),

    sortOrder: z.enum(["asc", "desc"]).optional().default("desc"),
  }),
});

// ─────────────────────────────────────────
// ORDER ID PARAM
// ─────────────────────────────────────────
export const orderIdSchema = z.object({
  params: z.object({
    id: z.uuid("Order ID must be a valid UUID"),
  }),
});

// ─────────────────────────────────────────
// INFERRED TYPES
// ─────────────────────────────────────────
export type CreateOrderInput = z.infer<typeof createOrderSchema>["body"];
export type UpdateOrderStatusInput = z.infer<
  typeof updateOrderStatusSchema
>["body"];
export type CancelOrderInput = z.infer<typeof cancelOrderSchema>["body"];
export type GetOrdersInput = z.infer<typeof getOrdersSchema>["query"];
