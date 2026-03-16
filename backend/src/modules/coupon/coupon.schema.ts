// src/modules/coupon/coupon.schema.ts

import { z } from "zod";

// ─────────────────────────────────────────
// REUSABLE FIELDS
// ─────────────────────────────────────────
const codeField = z
  .string({ error: "Coupon code is required" })
  .min(3, "Code must be at least 3 characters")
  .max(50, "Code must not exceed 50 characters")
  .trim()
  .toUpperCase()
  .regex(
    /^[A-Z0-9_-]+$/,
    "Code can only contain uppercase letters, numbers, hyphens and underscores",
  );

const discountValueField = z
  .number({ error: "Discount value is required" })
  .positive("Discount value must be greater than 0");

// ─────────────────────────────────────────
// CREATE COUPON
// ─────────────────────────────────────────
export const createCouponSchema = z.object({
  body: z
    .object({
      code: codeField,
      description: z.string().max(500).trim().optional(),

      // discount details
      discountType: z.enum(["PERCENTAGE", "FLAT", "FREE_SHIPPING"], {
        error: "Invalid discount type",
      }),
      discountValue: discountValueField,

      // restrictions
      minOrderAmount: z
        .number()
        .positive("Minimum order amount must be greater than 0")
        .optional(),
      maxDiscountAmount: z
        .number()
        .positive("Maximum discount amount must be greater than 0")
        .optional(),
      maxUses: z
        .number()
        .int("Max uses must be a whole number")
        .positive("Max uses must be greater than 0")
        .optional(),
      maxUsesPerUser: z.number().int().positive().default(1),

      // validity
      validFrom: z.coerce.date({
        error: "Valid from date is required",
      }),
      validUntil: z.coerce.date().optional(),

      isActive: z.boolean().default(true),

      // where it applies
      appliesTo: z.enum(["ALL", "PRODUCT", "CATEGORY", "BRAND"]).default("ALL"),

      // restriction ids
      // required when appliesTo is not ALL
      restrictionIds: z
        .array(z.uuid("Each ID must be a valid UUID"))
        .optional(),
    })
    // percentage discount must be 1-100
    .refine(
      (data) => {
        if (data.discountType === "PERCENTAGE") {
          return data.discountValue <= 100;
        }
        return true;
      },
      {
        message: "Percentage discount cannot exceed 100%",
        path: ["discountValue"],
      },
    )
    // validUntil must be after validFrom
    .refine(
      (data) => {
        if (data.validUntil) {
          return data.validUntil > data.validFrom;
        }
        return true;
      },
      {
        message: "Valid until date must be after valid from date",
        path: ["validUntil"],
      },
    )
    // if appliesTo is not ALL — restrictionIds required
    .refine(
      (data) => {
        if (data.appliesTo !== "ALL") {
          return data.restrictionIds && data.restrictionIds.length > 0;
        }
        return true;
      },
      {
        message:
          "Restriction IDs are required when coupon applies to specific products, categories or brands",
        path: ["restrictionIds"],
      },
    )
    // FREE_SHIPPING discount value should be 0
    .refine(
      (data) => {
        if (data.discountType === "FREE_SHIPPING") {
          return data.discountValue === 0;
        }
        return true;
      },
      {
        message: "Discount value must be 0 for free shipping coupons",
        path: ["discountValue"],
      },
    ),
});

// ─────────────────────────────────────────
// UPDATE COUPON
// ─────────────────────────────────────────
export const updateCouponSchema = z.object({
  params: z.object({
    id: z.uuid("Coupon ID must be a valid UUID"),
  }),
  body: z
    .object({
      description: z.string().max(500).trim().optional(),
      minOrderAmount: z.number().positive().optional().nullable(),
      maxDiscountAmount: z.number().positive().optional().nullable(),
      maxUses: z.number().int().positive().optional().nullable(),
      maxUsesPerUser: z.number().int().positive().optional(),
      validUntil: z.coerce.date().optional().nullable(),
      isActive: z.boolean().optional(),
    })
    .refine(
      (data) => Object.keys(data).length > 0,
      "At least one field must be provided to update",
    ),
});

// ─────────────────────────────────────────
// VALIDATE COUPON — customer applies coupon
// ─────────────────────────────────────────
export const validateCouponSchema = z.object({
  body: z.object({
    code: codeField,
    cartTotal: z
      .number({ error: "Cart total is required" })
      .positive("Cart total must be greater than 0"),
  }),
});

// ─────────────────────────────────────────
// COUPON ID PARAM
// ─────────────────────────────────────────
export const couponIdSchema = z.object({
  params: z.object({
    id: z.uuid("Coupon ID must be a valid UUID"),
  }),
});

// ─────────────────────────────────────────
// GET ALL COUPONS — admin filters
// ─────────────────────────────────────────
export const getCouponsSchema = z.object({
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

    search: z.string().max(100).optional(),

    isActive: z
      .enum(["true", "false"])
      .optional()
      .transform((val) => {
        if (val === "true") return true;
        if (val === "false") return false;
        return undefined;
      }),

    discountType: z.enum(["PERCENTAGE", "FLAT", "FREE_SHIPPING"]).optional(),
  }),
});

// ─────────────────────────────────────────
// INFERRED TYPES
// ─────────────────────────────────────────
export type CreateCouponInput = z.infer<typeof createCouponSchema>["body"];
export type UpdateCouponInput = z.infer<typeof updateCouponSchema>["body"];
export type ValidateCouponInput = z.infer<typeof validateCouponSchema>["body"];
export type GetCouponsInput = z.infer<typeof getCouponsSchema>["query"];
