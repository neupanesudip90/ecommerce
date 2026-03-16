// src/modules/shipment/shipment.controller.ts

import { asyncHandler } from "../../utils/asyncHandler.js";
import {
  sendSuccess,
  sendCreated,
  sendPaginated,
} from "../../utils/apiResponse.js";
import * as shipmentService from "./shipment.service.js";
import type { GetShipmentsInput } from "./shipment.schema.js";

// ─────────────────────────────────────────
// GET SHIPMENT BY ORDER — customer/admin
// GET /api/v1/shipments/order/:orderId
// ─────────────────────────────────────────
export const getShipmentByOrder = asyncHandler(async (req, res) => {
  const { orderId } = req.params as { orderId: string };

  // admin can see any shipment
  // customer can only see their own
  const userId =
    req.user!.role === "ADMIN" ? undefined : req.user!.id;

  const shipment = await shipmentService.getByOrderId(
    orderId,
    userId
  );
  sendSuccess(res, "Shipment fetched successfully", shipment);
});

// ─────────────────────────────────────────
// GET ALL SHIPMENTS — admin
// GET /api/v1/shipments
// ─────────────────────────────────────────
export const getAllShipments = asyncHandler(async (req, res) => {
  const filters = req.query as unknown as GetShipmentsInput;
  const { shipments, meta } = await shipmentService.getAll(filters);
  sendPaginated(
    res,
    "Shipments fetched successfully",
    shipments,
    meta
  );
});

// ─────────────────────────────────────────
// GET DELIVERY STATS — admin
// GET /api/v1/shipments/stats
// ─────────────────────────────────────────
export const getDeliveryStats = asyncHandler(async (_req, res) => {
  const stats = await shipmentService.getDeliveryStats();
  sendSuccess(res, "Delivery stats fetched successfully", stats);
});

// ─────────────────────────────────────────
// CREATE SHIPMENT — admin
// POST /api/v1/shipments/order/:orderId
// ─────────────────────────────────────────
export const createShipment = asyncHandler(async (req, res) => {
  const { orderId } = req.params as { orderId: string };
  const shipment = await shipmentService.create(
    orderId,
    req.body,
    req.user!.id
  );
  sendCreated(res, "Shipment created successfully", shipment);
});

// ─────────────────────────────────────────
// UPDATE SHIPMENT STATUS — admin
// PATCH /api/v1/shipments/order/:orderId
// ─────────────────────────────────────────
export const updateShipment = asyncHandler(async (req, res) => {
  const { orderId } = req.params as { orderId: string };
  const shipment = await shipmentService.updateStatus(
    orderId,
    req.body,
    req.user!.id
  );
  sendSuccess(res, "Shipment updated successfully", shipment);
});