// src/modules/shipment/shipment.routes.ts

import { Router } from "express";
import * as shipmentController from "./shipment.controller.js";
import { validate } from "../../middlewares/validate.middleware.js";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { authorizeAdmin } from "../../middlewares/role.middleware.js";
import {
  createShipmentSchema,
  updateShipmentSchema,
  orderIdParamSchema,
  getShipmentsSchema,
} from "./shipment.schema.js";

const router = Router();

// ─────────────────────────────────────────
// CUSTOMER + ADMIN — get shipment by order
// ─────────────────────────────────────────
router.get(
  "/order/:orderId",
  authenticate,
  validate(orderIdParamSchema),
  shipmentController.getShipmentByOrder,
);

// ─────────────────────────────────────────
// ADMIN ONLY ROUTES
// ─────────────────────────────────────────

// stats — must be before /:orderId
router.get(
  "/stats",
  authenticate,
  authorizeAdmin,
  shipmentController.getDeliveryStats,
);

// get all shipments
router.get(
  "/",
  authenticate,
  authorizeAdmin,
  validate(getShipmentsSchema),
  shipmentController.getAllShipments,
);

// create shipment
router.post(
  "/order/:orderId",
  authenticate,
  authorizeAdmin,
  validate(createShipmentSchema),
  shipmentController.createShipment,
);

// update shipment status
router.patch(
  "/order/:orderId",
  authenticate,
  authorizeAdmin,
  validate(updateShipmentSchema),
  shipmentController.updateShipment,
);

export default router;
