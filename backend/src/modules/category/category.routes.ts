// src/modules/category/category.routes.ts

import { Router } from "express";
import * as categoryController from "./category.controller.js";
import { validate } from "../../middlewares/validate.middleware.js";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { authorizeAdmin } from "../../middlewares/role.middleware.js";
import {
  createCategorySchema,
  updateCategorySchema,
  categoryIdSchema,
  getCategoriesSchema,
} from "./category.schema.js";

const router = Router();

// ─────────────────────────────────────────
// PUBLIC ROUTES
// no auth required — anyone can browse
// ─────────────────────────────────────────
router.get(
  "/",
  validate(getCategoriesSchema),
  categoryController.getAllCategories,
);

router.get("/tree", categoryController.getCategoryTree);

router.get("/slug/:slug", categoryController.getCategoryBySlug);

router.get(
  "/:id",
  validate(categoryIdSchema),
  categoryController.getCategoryById,
);

// ─────────────────────────────────────────
// ADMIN ROUTES
// authenticate → verify JWT token
// authorizeAdmin → verify role is ADMIN
// ─────────────────────────────────────────
router.post(
  "/",
  authenticate,
  authorizeAdmin,
  validate(createCategorySchema),
  categoryController.createCategory,
);

router.patch(
  "/:id",
  authenticate,
  authorizeAdmin,
  validate(updateCategorySchema),
  categoryController.updateCategory,
);

router.delete(
  "/:id",
  authenticate,
  authorizeAdmin,
  validate(categoryIdSchema),
  categoryController.deleteCategory,
);

export default router;
