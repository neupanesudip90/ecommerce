// src/modules/brand/brand.routes.ts

import { Router } from "express";
import * as brandController from "./brand.controller.js";
import { validate } from "../../middlewares/validate.middleware.js";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { authorizeAdmin } from "../../middlewares/role.middleware.js";
import {
  createBrandSchema,
  updateBrandSchema,
  brandIdSchema,
  getBrandsSchema,
} from "./brand.schema.js";

const router = Router();

// ─────────────────────────────────────────
// PUBLIC ROUTES
// ─────────────────────────────────────────
router.get(
  "/",
  validate(getBrandsSchema),
  brandController.getAllBrands
);

router.get(
  "/slug/:slug",
  brandController.getBrandBySlug
);

router.get(
  "/:id",
  validate(brandIdSchema),
  brandController.getBrandById
);

// ─────────────────────────────────────────
// ADMIN ROUTES
// ─────────────────────────────────────────
router.post(
  "/",
  authenticate,
  authorizeAdmin,
  validate(createBrandSchema),
  brandController.createBrand
);

router.patch(
  "/:id",
  authenticate,
  authorizeAdmin,
  validate(updateBrandSchema),
  brandController.updateBrand
);

router.delete(
  "/:id",
  authenticate,
  authorizeAdmin,
  validate(brandIdSchema),
  brandController.deleteBrand
);

export default router;