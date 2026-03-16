// src/modules/payment/payment.routes.ts

import express, { Router } from "express";
import * as paymentController from "./payment.controller.js";
import { validate } from "../../middlewares/validate.middleware.js";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { authorizeAdmin } from "../../middlewares/role.middleware.js";
import {
  initiatePaymentSchema,
  verifyPaymentSchema,
  getPaymentsSchema,
} from "./payment.schema.js";

const router = Router();

// ─────────────────────────────────────────
// WEBHOOK — must be BEFORE express.json()
// needs raw body — not parsed JSON
// ─────────────────────────────────────────
router.post(
  "/webhook",
  express.raw({ type: "application/json" }), // ← raw body
  paymentController.stripeWebhook
);

// ─────────────────────────────────────────
// CUSTOMER ROUTES
// ─────────────────────────────────────────
router.post(
  "/initiate",
  authenticate,
  validate(initiatePaymentSchema),
  paymentController.initiatePayment
);

router.post(
  "/verify",
  authenticate,
  validate(verifyPaymentSchema),
  paymentController.verifyPayment
);

router.post(
  "/confirm-cod/:orderId",
  authenticate,
  paymentController.confirmCOD
);

router.get(
  "/order/:orderId",
  authenticate,
  paymentController.getPaymentByOrder
);

// ─────────────────────────────────────────
// ADMIN ROUTES
// ─────────────────────────────────────────
router.get(
  "/",
  authenticate,
  authorizeAdmin,
  validate(getPaymentsSchema),
  paymentController.getAllPayments
);

router.post(
  "/refund/:orderId",
  authenticate,
  authorizeAdmin,
  paymentController.refundPayment
);

export default router;