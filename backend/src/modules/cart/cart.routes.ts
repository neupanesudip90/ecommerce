// src/modules/cart/cart.routes.ts

import { Router } from "express";
import * as cartController from "./cart.controller.js";
import { validate } from "../../middlewares/validate.middleware.js";
import { authenticate } from "../../middlewares/auth.middleware.js";
import {
  addToCartSchema,
  updateCartItemSchema,
  cartItemIdSchema,
  saveForLaterSchema,
} from "./cart.schema.js";

const router = Router();

// ─────────────────────────────────────────
// ALL CART ROUTES — authenticated user
// ─────────────────────────────────────────

// get cart
router.get("/", authenticate, cartController.getCart);

// get cart count — for navbar badge
router.get("/count", authenticate, cartController.getCartCount);

// add to cart
router.post(
  "/",
  authenticate,
  validate(addToCartSchema),
  cartController.addToCart,
);

// update quantity
router.patch(
  "/:itemId",
  authenticate,
  validate(updateCartItemSchema),
  cartController.updateCartItem,
);

// remove item
router.delete(
  "/:itemId",
  authenticate,
  validate(cartItemIdSchema),
  cartController.removeFromCart,
);

// save for later
router.patch(
  "/:itemId/save",
  authenticate,
  validate(saveForLaterSchema),
  cartController.saveForLater,
);

// move to cart
router.patch(
  "/:itemId/move-to-cart",
  authenticate,
  validate(saveForLaterSchema),
  cartController.moveToCart,
);

// clear entire cart
router.delete("/", authenticate, cartController.clearCart);

export default router;
