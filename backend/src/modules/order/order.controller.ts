// src/modules/order/order.controller.ts

import { asyncHandler } from "../../utils/asyncHandler.js";
import {
  sendSuccess,
  sendCreated,
  sendPaginated,
} from "../../utils/apiResponse.js";
import * as orderService from "./order.service.js";
import type { GetOrdersInput } from "./order.schema.js";

// ─────────────────────────────────────────
// CREATE ORDER
// POST /api/v1/orders
// ─────────────────────────────────────────
export const createOrder = asyncHandler(async (req, res) => {
  const order = await orderService.create(req.user!.id, req.body);
  sendCreated(res, "Order placed successfully", order);
});

// ─────────────────────────────────────────
// GET MY ORDERS
// GET /api/v1/orders/my
// ─────────────────────────────────────────
export const getMyOrders = asyncHandler(async (req, res) => {
  const filters = req.query as unknown as GetOrdersInput;
  const { orders, meta } = await orderService.getMyOrders(
    req.user!.id,
    filters,
  );
  sendPaginated(res, "Orders fetched successfully", orders, meta);
});

// ─────────────────────────────────────────
// GET ORDER BY ID
// GET /api/v1/orders/:id
// ─────────────────────────────────────────
export const getOrderById = asyncHandler(async (req, res) => {
  const { id } = req.params as { id: string };
  const order = await orderService.getById(id, req.user!.id);
  sendSuccess(res, "Order fetched successfully", order);
});

// ─────────────────────────────────────────
// CANCEL ORDER
// PATCH /api/v1/orders/:id/cancel
// ─────────────────────────────────────────
export const cancelOrder = asyncHandler(async (req, res) => {
  const { id } = req.params as { id: string };
  const order = await orderService.cancelOrder(id, req.user!.id, req.body);
  sendSuccess(res, "Order cancelled successfully", order);
});

// ─────────────────────────────────────────
// ADMIN — GET ALL ORDERS
// GET /api/v1/orders
// ─────────────────────────────────────────
export const getAllOrders = asyncHandler(async (req, res) => {
  const filters = req.query as unknown as GetOrdersInput;
  const { orders, meta } = await orderService.getAllOrders(filters);
  sendPaginated(res, "Orders fetched successfully", orders, meta);
});

// ─────────────────────────────────────────
// ADMIN — GET ORDER BY ID
// GET /api/v1/orders/admin/:id
// ─────────────────────────────────────────
export const getOrderByIdAdmin = asyncHandler(async (req, res) => {
  const { id } = req.params as { id: string };
  const order = await orderService.getById(id); // no userId check
  sendSuccess(res, "Order fetched successfully", order);
});

// ─────────────────────────────────────────
// ADMIN — UPDATE ORDER STATUS
// PATCH /api/v1/orders/:id/status
// ─────────────────────────────────────────
export const updateOrderStatus = asyncHandler(async (req, res) => {
  const { id } = req.params as { id: string };
  const order = await orderService.updateStatus(id, req.body, req.user!.id);
  sendSuccess(res, "Order status updated successfully", order);
});
