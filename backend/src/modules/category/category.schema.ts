// src/modules/category/category.schema.ts

import { z } from "zod";
// REUSABLE FIELD DEFINITIONS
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
    "Slug must be lowercase letters, numbers and hyphens only — example: mens-t-shirts",
  );

const imageField = z.url("Image must be a valid URL").optional();

const imagePublicIdField = z // ✅ ADD THIS
  .string()
  .optional();


const parentIdField = z
  .uuid("Parent category ID must be a valid UUID")
  .optional()
  .nullable();

const displayOrderField = z
  .number()
  .int("Display order must be a whole number")
  .min(0, "Display order must be 0 or greater")
  .default(0);

const isActiveField = z.boolean().default(true);

// CREATE CATEGORY
export const createCategorySchema = z.object({
  body: z.object({
    name: nameField,
    slug: slugField,
    image: imageField,
    parentId: parentIdField,
    imagePublicId: imagePublicIdField,
    displayOrder: displayOrderField,
    isActive: isActiveField,
  }),
});

// UPDATE CATEGORY
// all fields optional — only send what changes
export const updateCategorySchema = z.object({
  params: z.object({
    id: z.uuid("Category ID must be a valid UUID"),
  }),
  body: z
    .object({
      name: nameField.optional(),
      slug: slugField.optional(),
      image: imageField,
      parentId: parentIdField,
      imagePublicId: imagePublicIdField,
      displayOrder: displayOrderField.optional(),
      isActive: isActiveField.optional(),
    })
    .refine(
      (data) => Object.keys(data).length > 0,
      "At least one field must be provided to update",
    ),
});

// GET / DELETE BY ID — params only
export const categoryIdSchema = z.object({
  params: z.object({
    id: z.uuid("Category ID must be a valid UUID"),
  }),
});

// GET ALL — query params for filtering
export const getCategoriesSchema = z.object({
  query: z.object({
    page: z
      .string()
      .optional()
      .transform((val) => (val ? Number.parseInt(val, 10) : 1))
      .pipe(z.number().int().min(1, "Page must be at least 1")),

    limit: z
      .string()
      .optional()
      .transform((val) => (val ? Number.parseInt(val, 10) : 10))
      .pipe(z.number().int().min(1).max(100, "Limit must not exceed 100")),

    isActive: z
      .enum(["true", "false"])
      .optional()
      .transform((val) => {
        if (val === "true") return true;
        if (val === "false") return false;
        return undefined;
      }),

    parentId: z
      .uuid("Parent ID must be a valid UUID")
      .optional()
      .nullable(),

    search: z
      .string()
      .max(100, "Search term must not exceed 100 characters")
      .optional(),
  }),
});

// INFERRED TYPES
//it automatically creates types based on the zod schemas, so we can use them in controllers for type safety and autocompletion.
export type CreateCategoryInput = z.infer<typeof createCategorySchema>["body"];

export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>["body"];

export type GetCategoriesInput = z.infer<typeof getCategoriesSchema>["query"];