// src/modules/product/product.routes.ts

import { Router } from "express";
import * as productController from "./product.controller.js";
import { validate } from "../../middlewares/validate.middleware.js";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { authorizeAdmin } from "../../middlewares/role.middleware.js";
import {
  createProductSchema,
  updateProductSchema,
  productIdSchema,
  getProductsSchema,
} from "./product.schema.js";

const router = Router();

// ─────────────────────────────────────────
// PUBLIC ROUTES
// ─────────────────────────────────────────
router.get("/", validate(getProductsSchema), productController.getAllProducts);

router.get("/featured", productController.getFeaturedProducts);

router.get("/new-arrivals", productController.getNewArrivalProducts);

router.get("/slug/:slug", productController.getProductBySlug);

router.get("/:id", validate(productIdSchema), productController.getProductById);

// ─────────────────────────────────────────
// ADMIN ROUTES
// ─────────────────────────────────────────
router.post(
  "/",
  authenticate,
  authorizeAdmin,
  validate(createProductSchema),
  productController.createProduct,
);

router.patch(
  "/:id",
  authenticate,
  authorizeAdmin,
  validate(updateProductSchema),
  productController.updateProduct,
);

router.delete(
  "/:id",
  authenticate,
  authorizeAdmin,
  validate(productIdSchema),
  productController.deleteProduct,
);

export default router;
