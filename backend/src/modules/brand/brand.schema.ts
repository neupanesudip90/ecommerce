// src/modules/brand/brand.schema.ts

import { z } from "zod";

// ─────────────────────────────────────────
// REUSABLE FIELDS
// ─────────────────────────────────────────
const nameField = z
  .string({ error: "Name is required" })
  .min(2, "Name must be at least 2 characters")
  .max(100, "Name must not exceed 100 characters")
  .trim();

const slugField = z
  .string({ error: "Slug is required" })
  .min(2, "Slug must be at least 2 characters")
  .max(100, "Slug must not exceed 100 characters")
  .trim()
  .toLowerCase()
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    "Slug must be lowercase letters, numbers and hyphens only — example: nike-sports",
  );

const descriptionField = z
  .string()
  .max(500, "Description must not exceed 500 characters")
  .trim()
    .optional();
  
    const logoPublicIdField = z // ✅ ADD THIS
      .string()
      .optional();

const logoUrlField = z.url("Logo must be a valid URL").optional();

const isActiveField = z.boolean().default(true);

// ─────────────────────────────────────────
// CREATE BRAND
// ─────────────────────────────────────────
export const createBrandSchema = z.object({
  body: z.object({
    name: nameField,
    slug: slugField,
    description: descriptionField,
    logoUrl: logoUrlField,
    logoPublicId: logoPublicIdField,
    isActive: isActiveField,
  }),
});

// ─────────────────────────────────────────
// UPDATE BRAND
// all fields optional
// ─────────────────────────────────────────
export const updateBrandSchema = z.object({
  params: z.object({
    id: z.uuid("Brand ID must be a valid UUID"),
  }),
  body: z
    .object({
      name: nameField.optional(),
      slug: slugField.optional(),
      description: descriptionField,
      logoUrl: logoUrlField,
      logoPublicId: logoPublicIdField,
      isActive: isActiveField.optional(),
    })
    .refine(
      (data) => Object.keys(data).length > 0,
      "At least one field must be provided to update",
    ),
});

// ─────────────────────────────────────────
// GET / DELETE BY ID
// ─────────────────────────────────────────
export const brandIdSchema = z.object({
  params: z.object({
    id: z.uuid("Brand ID must be a valid UUID"),
  }),
});

// ─────────────────────────────────────────
// GET ALL — query filters
// ─────────────────────────────────────────
export const getBrandsSchema = z.object({
  query: z.object({
    page: z
      .string()
      .optional()
      .transform((val) => (val ? parseInt(val, 10) : 1))
      .pipe(z.number().int().min(1, "Page must be at least 1")),

    limit: z
      .string()
      .optional()
      .transform((val) => (val ? parseInt(val, 10) : 10))
      .pipe(z.number().int().min(1).max(100, "Limit must not exceed 100")),

    isActive: z
      .enum(["true", "false"])
      .optional()
      .transform((val) => {
        if (val === "true") return true;
        if (val === "false") return false;
        return undefined;
      }),

    search: z
      .string()
      .max(100, "Search term must not exceed 100 characters")
      .optional(),
  }),
});

// ─────────────────────────────────────────
// INFERRED TYPES
// ─────────────────────────────────────────
export type CreateBrandInput = z.infer<typeof createBrandSchema>["body"];
export type UpdateBrandInput = z.infer<typeof updateBrandSchema>["body"];
export type GetBrandsInput = z.infer<typeof getBrandsSchema>["query"];
