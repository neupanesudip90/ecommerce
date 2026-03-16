// src/modules/auth/auth.schema.ts

import { z } from "zod";

// ─────────────────────────────────────────
// REUSABLE FIELDS
// ─────────────────────────────────────────
const emailField = z
  .email("Please provide a valid email address")
  .toLowerCase()
  .trim();

const passwordField = z
  .string({ error: "Password is required" })
  .min(8, "Password must be at least 8 characters")
  .max(100, "Password must not exceed 100 characters")
  .regex(
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])/,
    "Password must contain at least one uppercase letter, one lowercase letter, one number and one special character",
  );

const nameField = z
  .string({ error: "Name is required" })
  .min(2, "Name must be at least 2 characters")
  .max(100, "Name must not exceed 100 characters")
  .trim();

// ─────────────────────────────────────────
// SIGNUP
// ─────────────────────────────────────────
export const signupSchema = z.object({
  body: z.object({
    name: nameField,
    email: emailField,
    password: passwordField,
    phone: z
      .string()
      .regex(/^\+?[1-9]\d{9,14}$/, "Please provide a valid phone number")
      .optional(),
  }),
});

// ─────────────────────────────────────────
// LOGIN
// ─────────────────────────────────────────
export const loginSchema = z.object({
  body: z.object({
    email: emailField,
    password: z
      .string({ error: "Password is required" })
      .min(1, "Password is required"),
  }),
});

// ─────────────────────────────────────────
// FORGOT PASSWORD
// ─────────────────────────────────────────
export const forgotPasswordSchema = z.object({
  body: z.object({
    email: emailField,
  }),
});

// ─────────────────────────────────────────
// RESET PASSWORD
// ─────────────────────────────────────────
export const resetPasswordSchema = z.object({
  body: z
    .object({
      token: z.string({ error: "Reset token is required" }),
      password: passwordField,
      confirmPassword: z.string({
        error: "Please confirm your password",
      }),
    })
    .refine((data) => data.password === data.confirmPassword, {
      message: "Passwords do not match",
      path: ["confirmPassword"],
    }),
});

// ─────────────────────────────────────────
// VERIFY EMAIL
// ─────────────────────────────────────────
export const verifyEmailSchema = z.object({
  body: z.object({
    token: z.string({ error: "Verification token is required" }),
  }),
});

// ─────────────────────────────────────────
// GOOGLE OAUTH
// ─────────────────────────────────────────
export const googleAuthSchema = z.object({
  body: z.object({
    idToken: z.string({ error: "Google ID token is required" }),
  }),
});

// ─────────────────────────────────────────
// INFERRED TYPES
// ─────────────────────────────────────────
export type SignupInput = z.infer<typeof signupSchema>["body"];
export type LoginInput = z.infer<typeof loginSchema>["body"];
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>["body"];
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>["body"];
export type GoogleAuthInput = z.infer<typeof googleAuthSchema>["body"];
