// src/modules/product/product.controller.ts

import { asyncHandler } from "../../utils/asyncHandler.js";
import {
  sendSuccess,
  sendCreated,
  sendPaginated,
  sendNoContent,
} from "../../utils/apiResponse.js";
import * as productService from "./product.service.js";
import type { GetProductsInput } from "./product.schema.js";

// ─────────────────────────────────────────
// GET ALL
// ─────────────────────────────────────────
export const getAllProducts = asyncHandler(async (req, res) => {
  const filters = req.query as unknown as GetProductsInput;
  const { products, total } = await productService.getAll(filters);

  const { page, limit } = filters;
  const totalPages = Math.ceil(total / limit);

  sendPaginated(res, "Products fetched successfully", products, {
    total,
    page,
    limit,
    totalPages,
    hasNextPage: page < totalPages,
    hasPrevPage: page > 1,
  });
});

// ─────────────────────────────────────────
// GET FEATURED
// ─────────────────────────────────────────
export const getFeaturedProducts = asyncHandler(async (req, res) => {
  const limit = Number(req.query.limit) || 8;
  const products = await productService.getFeatured(limit);
  sendSuccess(res, "Featured products fetched successfully", products);
});

// ─────────────────────────────────────────
// GET NEW ARRIVALS
// ─────────────────────────────────────────
export const getNewArrivalProducts = asyncHandler(async (req, res) => {
  const limit = Number(req.query.limit) || 8;
  const products = await productService.getNewArrivals(limit);
  sendSuccess(res, "New arrivals fetched successfully", products);
});

// ─────────────────────────────────────────
// GET BY ID
// ─────────────────────────────────────────
export const getProductById = asyncHandler(async (req, res) => {
  const { id } = req.params as { id: string };
  const product = await productService.getById(id);
  sendSuccess(res, "Product fetched successfully", product);
});

// ─────────────────────────────────────────
// GET BY SLUG
// ─────────────────────────────────────────
export const getProductBySlug = asyncHandler(async (req, res) => {
  const { slug } = req.params as { slug: string };
  const product = await productService.getBySlug(slug);
  sendSuccess(res, "Product fetched successfully", product);
});

// ─────────────────────────────────────────
// CREATE
// ─────────────────────────────────────────
export const createProduct = asyncHandler(async (req, res) => {
  const product = await productService.create(req.body);
  sendCreated(res, "Product created successfully", product);
});

// ─────────────────────────────────────────
// UPDATE
// ─────────────────────────────────────────
export const updateProduct = asyncHandler(async (req, res) => {
  const { id } = req.params as { id: string };
  const product = await productService.update(id, req.body);
  sendSuccess(res, "Product updated successfully", product);
});

// ─────────────────────────────────────────
// DELETE
// ─────────────────────────────────────────
export const deleteProduct = asyncHandler(async (req, res) => {
  const { id } = req.params as { id: string };
  await productService.remove(id);
  sendNoContent(res);
});
