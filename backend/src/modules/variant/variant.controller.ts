// src/modules/variant/variant.controller.ts

import { asyncHandler } from "../../utils/asyncHandler.js";
import {
  sendSuccess,
  sendCreated,
  sendNoContent,
} from "../../utils/apiResponse.js";
import * as variantService from "./variant.service.js";
import type { GetVariantsByProductInput } from "./variant.schema.js";

// ─────────────────────────────────────────
// GET ALL VARIANTS BY PRODUCT
// GET /api/v1/variants/product/:productId
// ─────────────────────────────────────────
export const getVariantsByProduct = asyncHandler(async (req, res) => {
  const { productId } = req.params as { productId: string };
  const filters = req.query as unknown as GetVariantsByProductInput;

  const variants = await variantService.getByProduct(productId, filters);
  sendSuccess(res, "Variants fetched successfully", variants);
});

// ─────────────────────────────────────────
// GET BY ID
// GET /api/v1/variants/:id
// ─────────────────────────────────────────
export const getVariantById = asyncHandler(async (req, res) => {
  const { id } = req.params as { id: string };
  const variant = await variantService.getById(id);
  sendSuccess(res, "Variant fetched successfully", variant);
});

// ─────────────────────────────────────────
// GET AVAILABLE STOCK
// GET /api/v1/variants/:id/stock
// ─────────────────────────────────────────
export const getStock = asyncHandler(async (req, res) => {
  const { id } = req.params as { id: string };
  const availableStock = await variantService.getAvailableStock(id);
  sendSuccess(res, "Stock fetched successfully", { availableStock });
});

// ─────────────────────────────────────────
// CREATE — admin only
// POST /api/v1/variants
// ─────────────────────────────────────────
export const createVariant = asyncHandler(async (req, res) => {
  const variant = await variantService.create(req.body);
  sendCreated(res, "Variant created successfully", variant);
});

// ─────────────────────────────────────────
// UPDATE — admin only
// PATCH /api/v1/variants/:id
// ─────────────────────────────────────────
export const updateVariant = asyncHandler(async (req, res) => {
  const { id } = req.params as { id: string };
  const variant = await variantService.update(id, req.body);
  sendSuccess(res, "Variant updated successfully", variant);
});

// ─────────────────────────────────────────
// DELETE — admin only
// DELETE /api/v1/variants/:id
// ─────────────────────────────────────────
export const deleteVariant = asyncHandler(async (req, res) => {
  const { id } = req.params as { id: string };
  await variantService.remove(id);
  sendNoContent(res);
});