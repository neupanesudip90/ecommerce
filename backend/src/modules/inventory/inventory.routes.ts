// src/modules/inventory/inventory.routes.ts

import { Router } from "express";
import * as inventoryController from "./inventory.controller.js";
import { validate } from "../../middlewares/validate.middleware.js";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { authorizeAdmin } from "../../middlewares/role.middleware.js";
import {
  restockSchema,
  updateThresholdSchema,
  manualAdjustmentSchema,
  variantIdParamSchema,
  getLogsSchema,
  getLowStockSchema,
} from "./inventory.schema.js";

const router = Router();

// ─────────────────────────────────────────
// ADMIN ONLY — all inventory routes
// ─────────────────────────────────────────

// low stock report — must be before /:variantId
router.get(
  "/low-stock",
  authenticate,
  authorizeAdmin,
  validate(getLowStockSchema),
  inventoryController.getLowStock,
);

// get inventory by variant
router.get(
  "/:variantId",
  authenticate,
  authorizeAdmin,
  validate(variantIdParamSchema),
  inventoryController.getInventory,
);

// get inventory logs
router.get(
  "/:variantId/logs",
  authenticate,
  authorizeAdmin,
  validate(getLogsSchema),
  inventoryController.getLogs,
);

// restock
router.post(
  "/:variantId/restock",
  authenticate,
  authorizeAdmin,
  validate(restockSchema),
  inventoryController.restock,
);

// manual adjustment
router.post(
  "/:variantId/adjust",
  authenticate,
  authorizeAdmin,
  validate(manualAdjustmentSchema),
  inventoryController.manualAdjustment,
);

// mark damaged
router.post(
  "/:variantId/damaged",
  authenticate,
  authorizeAdmin,
  validate(restockSchema), // same shape as restock
  inventoryController.markDamaged,
);

// update threshold
router.patch(
  "/:variantId/threshold",
  authenticate,
  authorizeAdmin,
  validate(updateThresholdSchema),
  inventoryController.updateThreshold,
);

export default router;
