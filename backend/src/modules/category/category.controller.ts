import { asyncHandler } from "../../utils/asyncHandler.js";
import {
  sendSuccess,
  sendCreated,
  sendPaginated,
  sendNoContent,
} from "../../utils/apiResponse.js";
import * as categoryService from "./category.service.js";
import type { GetCategoriesInput } from "./category.schema.js";

// ─────────────────────────────────────────
// GET ALL — with pagination and filters
// GET /api/v1/categories
// ─────────────────────────────────────────
export const getAllCategories = asyncHandler(async (req, res) => {
  const filters = req.query as unknown as GetCategoriesInput;
  const { categories, total } = await categoryService.getAll(filters);

  const { page, limit } = filters;
  const totalPages = Math.ceil(total / limit);

  sendPaginated(res, "Categories fetched successfully", categories, {
    total,
    page,
    limit,
    totalPages,
    hasNextPage: page < totalPages,
    hasPrevPage: page > 1,
  });
});

// ─────────────────────────────────────────
// GET TREE — for navbar
// GET /api/v1/categories/tree
// ─────────────────────────────────────────
export const getCategoryTree = asyncHandler(async (_req, res) => {
  const tree = await categoryService.getTree();
  sendSuccess(res, "Category tree fetched successfully", tree);
});

// ─────────────────────────────────────────
// GET BY ID
// GET /api/v1/categories/:id
// ─────────────────────────────────────────
export const getCategoryById = asyncHandler(async (req, res) => {
    const { id } = req.params as { id: string };
  const category = await categoryService.getById(id);
  sendSuccess(res, "Category fetched successfully", category);
});

// ─────────────────────────────────────────
// GET BY SLUG
// GET /api/v1/categories/slug/:slug
// ─────────────────────────────────────────
export const getCategoryBySlug = asyncHandler(async (req, res) => {
    const { slug } = req.params as { slug: string };
  const category = await categoryService.getBySlug(slug);
  sendSuccess(res, "Category fetched successfully", category);
});

// ─────────────────────────────────────────
// CREATE — admin only
// POST /api/v1/categories
// ─────────────────────────────────────────
export const createCategory = asyncHandler(async (req, res) => {
  const category = await categoryService.create(req.body);
  sendCreated(res, "Category created successfully", category);
});

// ─────────────────────────────────────────
// UPDATE — admin only
// PATCH /api/v1/categories/:id
// ─────────────────────────────────────────
export const updateCategory = asyncHandler(async (req, res) => {
    const { id } = req.params as { id: string };
  const category = await categoryService.update(id, req.body);
  sendSuccess(res, "Category updated successfully", category);
});

// ─────────────────────────────────────────
// DELETE — admin only
// DELETE /api/v1/categories/:id
// ─────────────────────────────────────────
export const deleteCategory = asyncHandler(async (req, res) => {
    const { id } = req.params as { id: string };
  await categoryService.remove(id);
  sendNoContent(res);
});