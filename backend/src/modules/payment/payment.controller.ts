// src/modules/payment/payment.controller.ts

import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess, sendPaginated } from "../../utils/apiResponse.js";
import { BadRequestError } from "../../utils/apiError.js";
import * as paymentService from "./payment.service.js";
import type { GetPaymentsInput } from "./payment.schema.js";

// ─────────────────────────────────────────
// INITIATE PAYMENT
// POST /api/v1/payments/initiate
// ─────────────────────────────────────────
export const initiatePayment = asyncHandler(async (req, res) => {
  const result = await paymentService.initiatePayment(req.user!.id, req.body);
  sendSuccess(res, "Payment initiated successfully", result);
});

// ─────────────────────────────────────────
// VERIFY PAYMENT
// POST /api/v1/payments/verify
// ─────────────────────────────────────────
export const verifyPayment = asyncHandler(async (req, res) => {
  const result = await paymentService.verifyPayment(req.user!.id, req.body);
  sendSuccess(res, result.message, result);
});

// ─────────────────────────────────────────
// STRIPE WEBHOOK
// POST /api/v1/payments/webhook
// IMPORTANT — must use raw body (not parsed JSON)
// ─────────────────────────────────────────
export const stripeWebhook = asyncHandler(async (req, res) => {
  const signature = req.headers["stripe-signature"] as string;

  if (!signature) {
    throw new BadRequestError("Missing stripe signature");
  }

  // req.body must be raw Buffer here
  // NOT parsed JSON
  await paymentService.handleWebhook(req.body, signature);

  // Stripe needs 200 response quickly
  res.status(200).json({ received: true });
});

// ─────────────────────────────────────────
// CONFIRM COD
// POST /api/v1/payments/confirm-cod/:orderId
// ─────────────────────────────────────────
export const confirmCOD = asyncHandler(async (req, res) => {
  const { orderId } = req.params as { orderId: string };
  const result = await paymentService.confirmCOD(req.user!.id, orderId);
  sendSuccess(res, result.message, null);
});

// ─────────────────────────────────────────
// GET PAYMENT BY ORDER
// GET /api/v1/payments/order/:orderId
// ─────────────────────────────────────────
export const getPaymentByOrder = asyncHandler(async (req, res) => {
  const { orderId } = req.params as { orderId: string };
  const payment = await paymentService.getByOrderId(orderId, req.user!.id);
  sendSuccess(res, "Payment fetched successfully", payment);
});

// ─────────────────────────────────────────
// ADMIN — GET ALL PAYMENTS
// GET /api/v1/payments
// ─────────────────────────────────────────
export const getAllPayments = asyncHandler(async (req, res) => {
  const filters = req.query as unknown as GetPaymentsInput;
  const { payments, meta } = await paymentService.getAll(filters);
  sendPaginated(res, "Payments fetched successfully", payments, meta);
});

// ─────────────────────────────────────────
// ADMIN — REFUND
// POST /api/v1/payments/refund/:orderId
// ─────────────────────────────────────────
export const refundPayment = asyncHandler(async (req, res) => {
  const { orderId } = req.params as { orderId: string };
  const result = await paymentService.refundPayment(orderId, req.user!.id);
  sendSuccess(res, result.message, null);
});
