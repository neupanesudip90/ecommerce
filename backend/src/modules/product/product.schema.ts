// src/modules/product/product.schema.ts

import { z } from "zod";

// ─────────────────────────────────────────
// REUSABLE FIELDS
// ─────────────────────────────────────────
const nameField = z
  .string({ error: "Name is required" })
  .min(2, "Name must be at least 2 characters")
  .max(200, "Name must not exceed 200 characters")
  .trim();

const slugField = z
  .string({ error: "Slug is required" })
  .min(2, "Slug must be at least 2 characters")
  .max(200, "Slug must not exceed 200 characters")
  .trim()
  .toLowerCase()
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    "Slug must be lowercase letters, numbers and hyphens only",
  );

const descriptionField = z
  .string({ error: "Description is required" })
  .min(10, "Description must be at least 10 characters")
  .trim();

// ─────────────────────────────────────────
// PRODUCT ATTRIBUTE SCHEMA
// ─────────────────────────────────────────
const productAttributeSchema = z.object({
  attributeName: z
    .string({ error: "Attribute name is required" })
    .min(1, "Attribute name cannot be empty")
    .trim(),
  attributeValue: z
    .string({ error: "Attribute value is required" })
    .min(1, "Attribute value cannot be empty")
    .trim(),
  displayOrder: z.number().int().min(0).default(0),
});

// ─────────────────────────────────────────
// PRODUCT IMAGE SCHEMA
// ─────────────────────────────────────────
const productImageSchema = z.object({
  imageUrl: z.url("Image must be a valid URL"),
  altText: z.string().max(200).trim().optional(),
  isPrimary: z.boolean().default(false),
    displayOrder: z.number().int().min(0).default(0),
  publicId: z.string().optional(), 
});

// ─────────────────────────────────────────
// CREATE PRODUCT
// ─────────────────────────────────────────
export const createProductSchema = z.object({
  body: z.object({
    name: nameField,
    slug: slugField,
    description: descriptionField,
    shortDescription: z
      .string()
      .max(300, "Short description must not exceed 300 characters")
      .trim()
      .optional(),

    // relations
    brandId: z.uuid("Brand ID must be a valid UUID"),
    categoryId: z.uuid("Category ID must be a valid UUID"),

    // flags
    isActive: z.boolean().default(true),
    isFeatured: z.boolean().default(false),
    isNewArrival: z.boolean().default(false),

    // SEO
    metaTitle: z
      .string()
      .max(100, "Meta title must not exceed 100 characters")
      .trim()
      .optional(),
    metaDescription: z
      .string()
      .max(200, "Meta description must not exceed 200 characters")
      .trim()
      .optional(),

    // optional on create — can add later
    attributes: z.array(productAttributeSchema).optional(),
    images: z.array(productImageSchema).optional(),
  }),
});

// ─────────────────────────────────────────
// UPDATE PRODUCT
// ─────────────────────────────────────────
export const updateProductSchema = z.object({
  params: z.object({
    id: z.uuid("Product ID must be a valid UUID"),
  }),
  body: z
    .object({
      name: nameField.optional(),
      slug: slugField.optional(),
      description: descriptionField.optional(),
      shortDescription: z.string().max(300).trim().optional(),
      brandId: z.uuid("Brand ID must be a valid UUID").optional(),
      categoryId: z.uuid("Category ID must be a valid UUID").optional(),
      isActive: z.boolean().optional(),
      isFeatured: z.boolean().optional(),
      isNewArrival: z.boolean().optional(),
      metaTitle: z.string().max(100).trim().optional(),
      metaDescription: z.string().max(200).trim().optional(),
    })
    .refine(
      (data) => Object.keys(data).length > 0,
      "At least one field must be provided to update",
    ),
});

// ─────────────────────────────────────────
// GET / DELETE BY ID
// ─────────────────────────────────────────
export const productIdSchema = z.object({
  params: z.object({
    id: z.uuid("Product ID must be a valid UUID"),
  }),
});

// ─────────────────────────────────────────
// GET ALL — query filters
// ─────────────────────────────────────────
export const getProductsSchema = z.object({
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

      search: z.string().max(100).optional(),
    publicId: z.string().optional(), 

    categoryId: z.uuid("Category ID must be a valid UUID").optional(),

    brandId: z.uuid("Brand ID must be a valid UUID").optional(),

    isActive: z
      .enum(["true", "false"])
      .optional()
      .transform((val) => {
        if (val === "true") return true;
        if (val === "false") return false;
        return undefined;
      }),

    isFeatured: z
      .enum(["true", "false"])
      .optional()
      .transform((val) => {
        if (val === "true") return true;
        if (val === "false") return false;
        return undefined;
      }),

    isNewArrival: z
      .enum(["true", "false"])
      .optional()
      .transform((val) => {
        if (val === "true") return true;
        if (val === "false") return false;
        return undefined;
      }),

    sortBy: z
      .enum(["createdAt", "name", "updatedAt"])
      .optional()
      .default("createdAt"),

    sortOrder: z.enum(["asc", "desc"]).optional().default("desc"),
  }),
});

// ─────────────────────────────────────────
// INFERRED TYPES
// ─────────────────────────────────────────
export type CreateProductInput = z.infer<typeof createProductSchema>["body"];
export type UpdateProductInput = z.infer<typeof updateProductSchema>["body"];
export type GetProductsInput = z.infer<typeof getProductsSchema>["query"];
