// src/modules/brand/brand.controller.ts

import { asyncHandler } from "../../utils/asyncHandler.js";
import {
  sendSuccess,
  sendCreated,
  sendPaginated,
  sendNoContent,
} from "../../utils/apiResponse.js";
import * as brandService from "./brand.service.js";
import type { GetBrandsInput } from "./brand.schema.js";

// ─────────────────────────────────────────
// GET ALL BRANDS
// ─────────────────────────────────────────
export const getAllBrands = asyncHandler(async (req, res) => {
  const filters = req.query as unknown as GetBrandsInput;
  const { brands, total } = await brandService.getAll(filters);

  const { page, limit } = filters;
  const totalPages = Math.ceil(total / limit);

  sendPaginated(res, "Brands fetched successfully", brands, {
    total,
    page,
    limit,
    totalPages,
    hasNextPage: page < totalPages,
    hasPrevPage: page > 1,
  });
});

// ─────────────────────────────────────────
// GET BY ID
// ─────────────────────────────────────────
export const getBrandById = asyncHandler(async (req, res) => {
  const { id } = req.params as { id: string };
  const brand = await brandService.getById(id);
  sendSuccess(res, "Brand fetched successfully", brand);
});

// ─────────────────────────────────────────
// GET BY SLUG
// ─────────────────────────────────────────
export const getBrandBySlug = asyncHandler(async (req, res) => {
  const { slug } = req.params as { slug: string };
  const brand = await brandService.getBySlug(slug);
  sendSuccess(res, "Brand fetched successfully", brand);
});

// ─────────────────────────────────────────
// CREATE — admin only
// ─────────────────────────────────────────
export const createBrand = asyncHandler(async (req, res) => {
  const brand = await brandService.create(req.body);
  sendCreated(res, "Brand created successfully", brand);
});

// ─────────────────────────────────────────
// UPDATE — admin only
// ─────────────────────────────────────────
export const updateBrand = asyncHandler(async (req, res) => {
  const { id } = req.params as { id: string };
  const brand = await brandService.update(id, req.body);
  sendSuccess(res, "Brand updated successfully", brand);
});

// ─────────────────────────────────────────
// DELETE — admin only
// ─────────────────────────────────────────
export const deleteBrand = asyncHandler(async (req, res) => {
  const { id } = req.params as { id: string };
  await brandService.remove(id);
  sendNoContent(res);
});
