// src/modules/order/order.routes.ts

import { Router } from "express";
import * as orderController from "./order.controller.js";
import { validate } from "../../middlewares/validate.middleware.js";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { authorizeAdmin } from "../../middlewares/role.middleware.js";
import {
  createOrderSchema,
  updateOrderStatusSchema,
  cancelOrderSchema,
  getOrdersSchema,
  orderIdSchema,
} from "./order.schema.js";

const router = Router();

// ─────────────────────────────────────────
// CUSTOMER ROUTES
// ─────────────────────────────────────────

// get my orders
router.get(
  "/my",
  authenticate,
  validate(getOrdersSchema),
  orderController.getMyOrders,
);

// get single order
router.get(
  "/:id",
  authenticate,
  validate(orderIdSchema),
  orderController.getOrderById,
);

// create order
router.post(
  "/",
  authenticate,
  validate(createOrderSchema),
  orderController.createOrder,
);

// cancel order
router.patch(
  "/:id/cancel",
  authenticate,
  validate(cancelOrderSchema),
  orderController.cancelOrder,
);

// ─────────────────────────────────────────
// ADMIN ROUTES
// ─────────────────────────────────────────

// get all orders
router.get(
  "/",
  authenticate,
  authorizeAdmin,
  validate(getOrdersSchema),
  orderController.getAllOrders,
);

// get order by id — admin view
router.get(
  "/admin/:id",
  authenticate,
  authorizeAdmin,
  validate(orderIdSchema),
  orderController.getOrderByIdAdmin,
);

// update order status
router.patch(
  "/:id/status",
  authenticate,
  authorizeAdmin,
  validate(updateOrderStatusSchema),
  orderController.updateOrderStatus,
);

export default router;
