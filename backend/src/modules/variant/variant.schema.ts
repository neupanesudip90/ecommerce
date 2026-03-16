// src/modules/variant/variant.schema.ts

import { z } from "zod";

// ─────────────────────────────────────────
// REUSABLE FIELDS
// ─────────────────────────────────────────
const skuField = z
  .string({ error: "SKU is required" })
  .min(2, "SKU must be at least 2 characters")
  .max(100, "SKU must not exceed 100 characters")
  .trim()
  .toUpperCase(); // SKUs are always uppercase

const priceField = z
  .number({ error: "Price is required" })
  .positive("Price must be greater than 0")
  .multipleOf(0.01, "Price can have maximum 2 decimal places");

const sizeField = z
  .string({ error: "Size is required" })
  .min(1, "Size cannot be empty")
  .max(20, "Size must not exceed 20 characters")
  .trim();

const colorField = z
  .string({ error: "Color is required" })
  .min(1, "Color cannot be empty")
  .max(50, "Color must not exceed 50 characters")
  .trim();

// ─────────────────────────────────────────
// CREATE VARIANT
// ─────────────────────────────────────────
export const createVariantSchema = z.object({
  body: z
    .object({
      productId: z.uuid("Product ID must be a valid UUID"),
      sku: skuField,
      size: sizeField,
      color: colorField,
      colorHex: z
        .string()
        .regex(
          /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/,
          "Color hex must be a valid hex code — example: #FF0000",
        )
        .optional(),

      // pricing
      price: priceField,
      compareAtPrice: z
        .number()
        .positive("Compare price must be greater than 0")
        .multipleOf(0.01)
        .optional(),

      // physical
      weight: z.number().positive("Weight must be greater than 0").optional(),

      isActive: z.boolean().default(true),
      displayOrder: z.number().int().min(0).default(0),
    })
    // compareAtPrice must be greater than price
    .refine(
      (data) => {
        if (data.compareAtPrice && data.price) {
          return data.compareAtPrice > data.price;
        }
        return true;
      },
      {
        message: "Compare price must be greater than selling price",
        path: ["compareAtPrice"],
      },
    ),
});

// ─────────────────────────────────────────
// UPDATE VARIANT
// ─────────────────────────────────────────
export const updateVariantSchema = z.object({
  params: z.object({
    id: z.uuid("Variant ID must be a valid UUID"),
  }),
  body: z
    .object({
      sku: skuField.optional(),
      size: sizeField.optional(),
      color: colorField.optional(),
      colorHex: z
        .string()
        .regex(
          /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/,
          "Color hex must be a valid hex code",
        )
        .optional(),

      price: priceField.optional(),
      compareAtPrice: z
        .number()
        .positive("Compare price must be greater than 0")
        .multipleOf(0.01)
        .optional()
        .nullable(), // allow removing compareAtPrice

      weight: z.number().positive().optional().nullable(),
      isActive: z.boolean().optional(),
      displayOrder: z.number().int().min(0).optional(),
    })
    .refine(
      (data) => Object.keys(data).length > 0,
      "At least one field must be provided to update",
    )
    .refine(
      (data) => {
        if (data.compareAtPrice && data.price) {
          return data.compareAtPrice > data.price;
        }
        return true;
      },
      {
        message: "Compare price must be greater than selling price",
        path: ["compareAtPrice"],
      },
    ),
});

// ─────────────────────────────────────────
// GET / DELETE BY ID
// ─────────────────────────────────────────
export const variantIdSchema = z.object({
  params: z.object({
    id: z.uuid("Variant ID must be a valid UUID"),
  }),
});

// ─────────────────────────────────────────
// GET VARIANTS BY PRODUCT
// ─────────────────────────────────────────
export const getVariantsByProductSchema = z.object({
  params: z.object({
    productId: z.uuid("Product ID must be a valid UUID"),
  }),
  query: z.object({
    isActive: z
      .enum(["true", "false"])
      .optional()
      .transform((val) => {
        if (val === "true") return true;
        if (val === "false") return false;
        return undefined;
      }),
  }),
});

// ─────────────────────────────────────────
// INFERRED TYPES
// ─────────────────────────────────────────
export type CreateVariantInput = z.infer<typeof createVariantSchema>["body"];
export type UpdateVariantInput = z.infer<typeof updateVariantSchema>["body"];
export type GetVariantsByProductInput = z.infer<typeof getVariantsByProductSchema>["query"];
