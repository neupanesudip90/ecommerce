// src/modules/auth/auth.routes.ts

import { Router } from "express";
import * as authController from "./auth.controller.js";
import { validate } from "../../middlewares/validate.middleware.js";
import { authenticate } from "../../middlewares/auth.middleware.js";
import {
  signupSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from "./auth.schema.js";

const router = Router();

// ─────────────────────────────────────────
// PUBLIC ROUTES — no auth required
// ─────────────────────────────────────────
router.post("/signup", validate(signupSchema), authController.signup);

router.post(
  "/verify-email",
  validate(verifyEmailSchema),
  authController.verifyEmail,
);

router.post("/login", validate(loginSchema), authController.login);

router.post("/refresh", authController.refresh);

router.post(
  "/forgot-password",
  validate(forgotPasswordSchema),
  authController.forgotPassword,
);

router.post(
  "/reset-password",
  validate(resetPasswordSchema),
  authController.resetPassword,
);

// ─────────────────────────────────────────
// PROTECTED ROUTES — auth required
// ─────────────────────────────────────────
router.post("/logout", authenticate, authController.logout);

router.post("/logout-all", authenticate, authController.logoutAll);

export default router;
