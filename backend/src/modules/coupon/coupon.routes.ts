// src/modules/coupon/coupon.routes.ts

import { Router } from "express";
import * as couponController from "./coupon.controller.js";
import { validate } from "../../middlewares/validate.middleware.js";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { authorizeAdmin } from "../../middlewares/role.middleware.js";
import {
  createCouponSchema,
  updateCouponSchema,
  validateCouponSchema,
  couponIdSchema,
  getCouponsSchema,
} from "./coupon.schema.js";

const router = Router();

// ─────────────────────────────────────────
// CUSTOMER ROUTES
// ─────────────────────────────────────────

// validate coupon — customer applies at checkout
router.post(
  "/validate",
  authenticate,
  validate(validateCouponSchema),
  couponController.validateCoupon,
);

// ─────────────────────────────────────────
// ADMIN ROUTES
// ─────────────────────────────────────────

// get all coupons
router.get(
  "/",
  authenticate,
  authorizeAdmin,
  validate(getCouponsSchema),
  couponController.getAllCoupons,
);

// get coupon stats
router.get(
  "/:id/stats",
  authenticate,
  authorizeAdmin,
  validate(couponIdSchema),
  couponController.getCouponStats,
);

// get coupon by id
router.get(
  "/:id",
  authenticate,
  authorizeAdmin,
  validate(couponIdSchema),
  couponController.getCouponById,
);

// create coupon
router.post(
  "/",
  authenticate,
  authorizeAdmin,
  validate(createCouponSchema),
  couponController.createCoupon,
);

// update coupon
router.patch(
  "/:id",
  authenticate,
  authorizeAdmin,
  validate(updateCouponSchema),
  couponController.updateCoupon,
);

// delete coupon
router.delete(
  "/:id",
  authenticate,
  authorizeAdmin,
  validate(couponIdSchema),
  couponController.deleteCoupon,
);

export default router;
