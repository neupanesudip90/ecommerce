// src/modules/inventory/inventory.controller.ts

import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess, sendPaginated } from "../../utils/apiResponse.js";
import * as inventoryService from "./inventory.service.js";
import type { GetLogsInput, GetLowStockInput } from "./inventory.schema.js";

// ─────────────────────────────────────────
// GET INVENTORY BY VARIANT
// GET /api/v1/inventory/:variantId
// ─────────────────────────────────────────
export const getInventory = asyncHandler(async (req, res) => {
  const { variantId } = req.params as { variantId: string };
  const inventory = await inventoryService.getByVariant(variantId);
  sendSuccess(res, "Inventory fetched successfully", inventory);
});

// ─────────────────────────────────────────
// RESTOCK
// POST /api/v1/inventory/:variantId/restock
// ─────────────────────────────────────────
export const restock = asyncHandler(async (req, res) => {
  const { variantId } = req.params as { variantId: string };
  const adminId = req.user!.id;

  const inventory = await inventoryService.restock(
    variantId,
    req.body,
    adminId,
  );

  sendSuccess(res, "Stock restocked successfully", inventory);
});

// ─────────────────────────────────────────
// MANUAL ADJUSTMENT
// POST /api/v1/inventory/:variantId/adjust
// ─────────────────────────────────────────
export const manualAdjustment = asyncHandler(async (req, res) => {
  const { variantId } = req.params as { variantId: string };
  const adminId = req.user!.id;

  const inventory = await inventoryService.manualAdjustment(
    variantId,
    req.body,
    adminId,
  );

  sendSuccess(res, "Stock adjusted successfully", inventory);
});

// ─────────────────────────────────────────
// MARK DAMAGED
// POST /api/v1/inventory/:variantId/damaged
// ─────────────────────────────────────────
export const markDamaged = asyncHandler(async (req, res) => {
  const { variantId } = req.params as { variantId: string };
  const adminId = req.user!.id;
  const { quantity, note } = req.body;

  const inventory = await inventoryService.markDamaged(
    variantId,
    quantity,
    note,
    adminId,
  );

  sendSuccess(res, "Stock marked as damaged", inventory);
});

// ─────────────────────────────────────────
// UPDATE THRESHOLD
// PATCH /api/v1/inventory/:variantId/threshold
// ─────────────────────────────────────────
export const updateThreshold = asyncHandler(async (req, res) => {
  const { variantId } = req.params as { variantId: string };

  const inventory = await inventoryService.updateThreshold(variantId, req.body);

  sendSuccess(res, "Low stock threshold updated successfully", inventory);
});

// ─────────────────────────────────────────
// GET INVENTORY LOGS
// GET /api/v1/inventory/:variantId/logs
// ─────────────────────────────────────────
export const getLogs = asyncHandler(async (req, res) => {
  const { variantId } = req.params as { variantId: string };
  const filters = req.query as unknown as GetLogsInput;

  const { logs, meta } = await inventoryService.getLogs(variantId, filters);

  sendPaginated(res, "Inventory logs fetched successfully", logs, meta);
});

// ─────────────────────────────────────────
// GET LOW STOCK REPORT
// GET /api/v1/inventory/low-stock
// ─────────────────────────────────────────
export const getLowStock = asyncHandler(async (req, res) => {
  const filters = req.query as unknown as GetLowStockInput;
  const { items, meta } = await inventoryService.getLowStock(filters);

  sendPaginated(res, "Low stock report fetched successfully", items, meta);
});
