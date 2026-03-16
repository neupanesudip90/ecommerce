// src/modules/variant/variant.routes.ts

import { Router } from "express";
import * as variantController from "./variant.controller.js";
import { validate } from "../../middlewares/validate.middleware.js";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { authorizeAdmin } from "../../middlewares/role.middleware.js";
import {
  createVariantSchema,
  updateVariantSchema,
  variantIdSchema,
  getVariantsByProductSchema,
} from "./variant.schema.js";

const router = Router();

// ─────────────────────────────────────────
// PUBLIC ROUTES
// ─────────────────────────────────────────

// get all variants of a product
router.get(
  "/product/:productId",
  validate(getVariantsByProductSchema),
  variantController.getVariantsByProduct,
);

// get single variant
router.get("/:id", validate(variantIdSchema), variantController.getVariantById);

// get available stock
router.get("/:id/stock", validate(variantIdSchema), variantController.getStock);

// ─────────────────────────────────────────
// ADMIN ROUTES
// ─────────────────────────────────────────
router.post(
  "/",
  authenticate,
  authorizeAdmin,
  validate(createVariantSchema),
  variantController.createVariant,
);

router.patch(
  "/:id",
  authenticate,
  authorizeAdmin,
  validate(updateVariantSchema),
  variantController.updateVariant,
);

router.delete(
  "/:id",
  authenticate,
  authorizeAdmin,
  validate(variantIdSchema),
  variantController.deleteVariant,
);

export default router;
