// src/modules/coupon/coupon.controller.ts

import { asyncHandler } from "../../utils/asyncHandler.js";
import {
  sendSuccess,
  sendCreated,
  sendNoContent,
} from "../../utils/apiResponse.js";
import * as couponService from "./coupon.service.js";
import type { GetCouponsInput } from "./coupon.schema.js";

// ─────────────────────────────────────────
// VALIDATE COUPON — customer
// POST /api/v1/coupons/validate
// ─────────────────────────────────────────
export const validateCoupon = asyncHandler(async (req, res) => {
  const result = await couponService.validate(req.body, req.user!.id);
  sendSuccess(res, result.message, result);
});

// ─────────────────────────────────────────
// ADMIN — GET ALL COUPONS
// GET /api/v1/coupons
// ─────────────────────────────────────────
export const getAllCoupons = asyncHandler(async (req, res) => {
  const filters = req.query as unknown as GetCouponsInput;
  const { coupons, meta } = await couponService.getAll(filters);
  sendSuccess(res, "Coupons fetched successfully", { coupons, meta });
});

// ─────────────────────────────────────────
// ADMIN — GET COUPON BY ID
// GET /api/v1/coupons/:id
// ─────────────────────────────────────────
export const getCouponById = asyncHandler(async (req, res) => {
  const { id } = req.params as { id: string };
  const coupon = await couponService.getById(id);
  sendSuccess(res, "Coupon fetched successfully", coupon);
});

// ─────────────────────────────────────────
// ADMIN — GET USAGE STATS
// GET /api/v1/coupons/:id/stats
// ─────────────────────────────────────────
export const getCouponStats = asyncHandler(async (req, res) => {
  const { id } = req.params as { id: string };
  const stats = await couponService.getUsageStats(id);
  sendSuccess(res, "Coupon stats fetched successfully", stats);
});

// ─────────────────────────────────────────
// ADMIN — CREATE COUPON
// POST /api/v1/coupons
// ─────────────────────────────────────────
export const createCoupon = asyncHandler(async (req, res) => {
  const coupon = await couponService.create(req.body);
  sendCreated(res, "Coupon created successfully", coupon);
});

// ─────────────────────────────────────────
// ADMIN — UPDATE COUPON
// PATCH /api/v1/coupons/:id
// ─────────────────────────────────────────
export const updateCoupon = asyncHandler(async (req, res) => {
  const { id } = req.params as { id: string };
  const coupon = await couponService.update(id, req.body);
  sendSuccess(res, "Coupon updated successfully", coupon);
});

// ─────────────────────────────────────────
// ADMIN — DELETE COUPON
// DELETE /api/v1/coupons/:id
// ─────────────────────────────────────────
export const deleteCoupon = asyncHandler(async (req, res) => {
  const { id } = req.params as { id: string };
  await couponService.remove(id);
  sendNoContent(res);
});
