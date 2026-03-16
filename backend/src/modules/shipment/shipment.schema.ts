// src/modules/shipment/shipment.schema.ts

import { z } from "zod";

// ─────────────────────────────────────────
// CREATE SHIPMENT — admin
// ─────────────────────────────────────────
export const createShipmentSchema = z.object({
  params: z.object({
    orderId: z.uuid("Order ID must be a valid UUID"),
  }),
  body: z.object({
    carrier: z
      .string({ error: "Carrier is required" })
      .min(2, "Carrier name must be at least 2 characters")
      .max(100, "Carrier name must not exceed 100 characters")
      .trim(),
    trackingNumber: z
      .string({ error: "Tracking number is required" })
      .min(4, "Tracking number must be at least 4 characters")
      .max(100, "Tracking number must not exceed 100 characters")
      .trim(),
    trackingUrl: z.url("Tracking URL must be a valid URL").optional(),
    estimatedDelivery: z.coerce
      .date({
        error: "Estimated delivery date is required",
      })
      .refine(
        (date) => date > new Date(),
        "Estimated delivery date must be in the future",
      ),
  }),
});

// ─────────────────────────────────────────
// UPDATE SHIPMENT STATUS — admin
// ─────────────────────────────────────────
export const updateShipmentSchema = z.object({
  params: z.object({
    orderId: z.uuid("Order ID must be a valid UUID"),
  }),
  body: z.object({
    status: z.enum(
      [
        "PREPARING",
        "SHIPPED",
        "IN_TRANSIT",
        "OUT_FOR_DELIVERY",
        "DELIVERED",
        "RETURNED",
      ],
      { error: "Invalid shipment status" },
    ),
    trackingNumber: z.string().min(4).max(100).trim().optional(),
    trackingUrl: z.url("Tracking URL must be a valid URL").optional(),
    estimatedDelivery: z.coerce.date().optional(),
    note: z.string().max(500).trim().optional(),
  }),
});

// ─────────────────────────────────────────
// ORDER ID PARAM
// ─────────────────────────────────────────
export const orderIdParamSchema = z.object({
  params: z.object({
    orderId: z.uuid("Order ID must be a valid UUID"),
  }),
});

// ─────────────────────────────────────────
// GET ALL SHIPMENTS — admin filters
// ─────────────────────────────────────────
export const getShipmentsSchema = z.object({
  query: z.object({
    page: z
      .string()
      .optional()
      .transform((val) => (val ? parseInt(val, 10) : 1))
      .pipe(z.number().int().min(1)),

    limit: z
      .string()
      .optional()
      .transform((val) => (val ? parseInt(val, 10) : 10))
      .pipe(z.number().int().min(1).max(100)),

    status: z
      .enum([
        "PREPARING",
        "SHIPPED",
        "IN_TRANSIT",
        "OUT_FOR_DELIVERY",
        "DELIVERED",
        "RETURNED",
      ])
      .optional(),

    carrier: z.string().max(100).optional(),
  }),
});

// ─────────────────────────────────────────
// INFERRED TYPES
// ─────────────────────────────────────────
export type CreateShipmentInput = z.infer<typeof createShipmentSchema > ["body"];
export type UpdateShipmentInput = z.infer<typeof updateShipmentSchema > ["body"];
export type GetShipmentsInput = z.infer<typeof getShipmentsSchema > ["query"];
