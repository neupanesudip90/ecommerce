// src/modules/inventory/inventory.schema.ts

import { z } from "zod";

// ─────────────────────────────────────────
// RESTOCK SCHEMA
// admin adds stock to a variant
// ─────────────────────────────────────────
export const restockSchema = z.object({
  params: z.object({
    variantId: z.uuid("Variant ID must be a valid UUID"),
  }),
  body: z.object({
    quantity: z
      .number({ error: "Quantity is required" })
      .int("Quantity must be a whole number")
      .positive("Quantity must be greater than 0")
      .max(10000, "Cannot restock more than 10000 at once"),
    note: z
      .string()
      .max(500, "Note must not exceed 500 characters")
      .trim()
      .optional(),
  }),
});

// ─────────────────────────────────────────
// UPDATE THRESHOLD SCHEMA
// admin sets low stock alert level
// ─────────────────────────────────────────
export const updateThresholdSchema = z.object({
  params: z.object({
    variantId: z.uuid("Variant ID must be a valid UUID"),
  }),
  body: z.object({
    lowStockThreshold: z
      .number({ error: "Threshold is required" })
      .int("Threshold must be a whole number")
      .min(0, "Threshold cannot be negative")
      .max(1000, "Threshold cannot exceed 1000"),
  }),
});

// ─────────────────────────────────────────
// MANUAL ADJUSTMENT SCHEMA
// admin manually corrects stock count
// ─────────────────────────────────────────
export const manualAdjustmentSchema = z.object({
  params: z.object({
    variantId: z.uuid("Variant ID must be a valid UUID"),
  }),
  body: z.object({
    quantity: z
      .number({ error: "Quantity is required" })
      .int("Quantity must be a whole number"),
    // can be negative (remove) or positive (add)
    // example: -3 means remove 3 from stock
    //          +5 means add 5 to stock
    note: z
      .string({ error: "Note is required for manual adjustment" })
      .min(5, "Please provide a reason for this adjustment")
      .max(500)
      .trim(),
  }),
});

// ─────────────────────────────────────────
// GET INVENTORY BY VARIANT ID
// ─────────────────────────────────────────
export const variantIdParamSchema = z.object({
  params: z.object({
    variantId: z.uuid("Variant ID must be a valid UUID"),
  }),
});

// ─────────────────────────────────────────
// GET INVENTORY LOGS
// ─────────────────────────────────────────
export const getLogsSchema = z.object({
  params: z.object({
    variantId: z.uuid("Variant ID must be a valid UUID"),
  }),
  query: z.object({
    page: z
      .string()
      .optional()
      .transform((val) => (val ? Number.parseInt(val, 10) : 1))
      .pipe(z.number().int().min(1)),

    limit: z
      .string()
      .optional()
      .transform((val) => (val ? Number.parseInt(val, 10) : 20))
      .pipe(z.number().int().min(1).max(100)),

    changeType: z
      .enum([
        "RESTOCK",
        "SOLD",
        "RETURNED",
        "CANCELLED",
        "MANUAL_ADJUSTMENT",
        "DAMAGED",
      ])
      .optional(),
  }),
});

// ─────────────────────────────────────────
// GET LOW STOCK REPORT
// ─────────────────────────────────────────
export const getLowStockSchema = z.object({
  query: z.object({
    page: z
      .string()
      .optional()
      .transform((val) => (val ? Number.parseInt(val, 10) : 1))
      .pipe(z.number().int().min(1)),

    limit: z
      .string()
      .optional()
      .transform((val) => (val ? Number.parseInt(val, 10) : 20))
      .pipe(z.number().int().min(1).max(100)),
  }),
});

// ─────────────────────────────────────────
// INFERRED TYPES
// ─────────────────────────────────────────
export type RestockInput = z.infer<typeof restockSchema>["body"];
export type UpdateThresholdInput = z.infer<
  typeof updateThresholdSchema
>["body"];
export type ManualAdjustmentInput = z.infer<
  typeof manualAdjustmentSchema
>["body"];
export type GetLogsInput = z.infer<typeof getLogsSchema>["query"];
export type GetLowStockInput = z.infer<typeof getLowStockSchema>["query"];
