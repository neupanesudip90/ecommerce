// src/modules/payment/payment.schema.ts

import { z } from "zod";

// ─────────────────────────────────────────
// INITIATE PAYMENT
// ─────────────────────────────────────────
export const initiatePaymentSchema = z.object({
  body: z.object({
    orderId: z.uuid("Order ID must be a valid UUID"),
  }),
});

// ─────────────────────────────────────────
// VERIFY PAYMENT
// called after frontend confirms payment
// ─────────────────────────────────────────
export const verifyPaymentSchema = z.object({
  body: z.object({
    paymentIntentId: z.string({
      error: "Payment Intent ID is required",
    }),
    orderId: z.uuid("Order ID must be a valid UUID"),
  }),
});

// ─────────────────────────────────────────
// GET PAYMENTS — admin filters
// ─────────────────────────────────────────
export const getPaymentsSchema = z.object({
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

    status: z.enum(["PENDING", "SUCCESS", "FAILED", "REFUNDED"]).optional(),
  }),
});

// ─────────────────────────────────────────
// PAYMENT ID PARAM
// ─────────────────────────────────────────
export const paymentIdSchema = z.object({
  params: z.object({
    id: z.uuid("Payment ID must be a valid UUID"),
  }),
});

// ─────────────────────────────────────────
// INFERRED TYPES
// ─────────────────────────────────────────
export type InitiatePaymentInput = z.infer<typeof initiatePaymentSchema > ["body"];
export type VerifyPaymentInput = z.infer<typeof verifyPaymentSchema > ["body"];
export type GetPaymentsInput = z.infer<typeof getPaymentsSchema > ["query"];
