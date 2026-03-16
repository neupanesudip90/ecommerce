// src/modules/user/user.schema.ts

import { z } from "zod";

// ─────────────────────────────────────────
// REUSABLE FIELDS
// ─────────────────────────────────────────
const nameField = z
  .string({ error: "Name is required" })
  .min(2, "Name must be at least 2 characters")
  .max(100, "Name must not exceed 100 characters")
  .trim();

const phoneField = z
  .string()
  .regex(/^\+?[1-9]\d{9,14}$/, "Please provide a valid phone number")
  .optional()
  .nullable();

const addressField = z.object({
  label: z.string().max(50).trim().optional(),
  fullName: z
    .string({ error: "Full name is required" })
    .min(2, "Full name must be at least 2 characters")
    .max(100)
    .trim(),
  phone: z
    .string({ error: "Phone is required" })
    .regex(/^\+?[1-9]\d{9,14}$/, "Please provide a valid phone number"),
  addressLine1: z
    .string({ error: "Address line 1 is required" })
    .min(5, "Address must be at least 5 characters")
    .max(200)
    .trim(),
  addressLine2: z.string().max(200).trim().optional(),
  city: z.string({ error: "City is required" }).min(2).max(100).trim(),
  state: z.string({ error: "State is required" }).min(2).max(100).trim(),
  country: z.string({ error: "Country is required" }).min(2).max(100).trim(),
  postalCode: z
    .string({ error: "Postal code is required" })
    .min(4, "Postal code must be at least 4 characters")
    .max(20)
    .trim(),
  isDefault: z.boolean().default(false),
});

// ─────────────────────────────────────────
// UPDATE PROFILE
// ─────────────────────────────────────────
export const updateProfileSchema = z.object({
  body: z
    .object({
      name: nameField.optional(),
      phone: phoneField,
      avatar: z.url("Avatar must be a valid URL").optional(),
    })
    .refine(
      (data) => Object.keys(data).length > 0,
      "At least one field must be provided to update",
    ),
});

// ─────────────────────────────────────────
// CHANGE PASSWORD
// ─────────────────────────────────────────
export const changePasswordSchema = z.object({
  body: z
    .object({
      currentPassword: z
        .string({ error: "Current password is required" })
        .min(1, "Current password is required"),
      newPassword: z
        .string({ error: "New password is required" })
        .min(8, "Password must be at least 8 characters")
        .max(100)
        .regex(
          /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])/,
          "Password must contain uppercase, lowercase, number and special character",
        ),
      confirmPassword: z.string({
        error: "Please confirm your password",
      }),
    })
    .refine((data) => data.newPassword === data.confirmPassword, {
      message: "Passwords do not match",
      path: ["confirmPassword"],
    })
    .refine((data) => data.currentPassword !== data.newPassword, {
      message: "New password must be different from current password",
      path: ["newPassword"],
    }),
});

// ─────────────────────────────────────────
// CREATE ADDRESS
// ─────────────────────────────────────────
export const createAddressSchema = z.object({
  body: addressField,
});

// ─────────────────────────────────────────
// UPDATE ADDRESS
// ─────────────────────────────────────────
export const updateAddressSchema = z.object({
  params: z.object({
    addressId: z.uuid("Address ID must be a valid UUID"),
  }),
  body: z
    .object({
      label: z.string().max(50).trim().optional(),
      fullName: nameField.optional(),
      phone: z
        .string()
        .regex(/^\+?[1-9]\d{9,14}$/, "Please provide a valid phone number")
        .optional(),
      addressLine1: z.string().min(5).max(200).trim().optional(),
      addressLine2: z.string().max(200).trim().optional().nullable(),
      city: z.string().min(2).max(100).trim().optional(),
      state: z.string().min(2).max(100).trim().optional(),
      country: z.string().min(2).max(100).trim().optional(),
      postalCode: z.string().min(4).max(20).trim().optional(),
      isDefault: z.boolean().optional(),
    })
    .refine(
      (data) => Object.keys(data).length > 0,
      "At least one field must be provided to update",
    ),
});

// ─────────────────────────────────────────
// ADDRESS ID PARAM
// ─────────────────────────────────────────
export const addressIdSchema = z.object({
  params: z.object({
    addressId: z.uuid("Address ID must be a valid UUID"),
  }),
});

// ─────────────────────────────────────────
// USER ID PARAM — admin use
// ─────────────────────────────────────────
export const userIdSchema = z.object({
  params: z.object({
    id: z.uuid("User ID must be a valid UUID"),
  }),
});

// ─────────────────────────────────────────
// GET ALL USERS — admin
// ─────────────────────────────────────────
export const getUsersSchema = z.object({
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

    role: z.enum(["CUSTOMER", "ADMIN"]).optional(),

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
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>["body"];
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>["body"];
export type CreateAddressInput = z.infer<typeof createAddressSchema>["body"];
export type UpdateAddressInput = z.infer<typeof updateAddressSchema>["body"];
export type GetUsersInput = z.infer<typeof getUsersSchema>["query"];
