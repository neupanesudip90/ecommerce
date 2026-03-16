// src/modules/cart/cart.controller.ts

import { asyncHandler } from "../../utils/asyncHandler.js";
import {
  sendSuccess,
  sendCreated,
  sendNoContent,
} from "../../utils/apiResponse.js";
import * as cartService from "./cart.service.js";

// ─────────────────────────────────────────
// GET CART
// GET /api/v1/cart
// ─────────────────────────────────────────
export const getCart = asyncHandler(async (req, res) => {
  const cart = await cartService.getCart(req.user!.id);
  sendSuccess(res, "Cart fetched successfully", cart);
});

// ─────────────────────────────────────────
// GET CART COUNT
// GET /api/v1/cart/count
// ─────────────────────────────────────────
export const getCartCount = asyncHandler(async (req, res) => {
  const count = await cartService.getCartCount(req.user!.id);
  sendSuccess(res, "Cart count fetched successfully", count);
});

// ─────────────────────────────────────────
// ADD TO CART
// POST /api/v1/cart
// ─────────────────────────────────────────
export const addToCart = asyncHandler(async (req, res) => {
  const item = await cartService.addToCart(req.user!.id, req.body);
  sendCreated(res, "Item added to cart successfully", item);
});

// ─────────────────────────────────────────
// UPDATE CART ITEM
// PATCH /api/v1/cart/:itemId
// ─────────────────────────────────────────
export const updateCartItem = asyncHandler(async (req, res) => {
  const { itemId } = req.params as { itemId: string };
  const item = await cartService.updateCartItem(
    req.user!.id,
    itemId,
    req.body
  );
  sendSuccess(res, "Cart item updated successfully", item);
});

// ─────────────────────────────────────────
// REMOVE FROM CART
// DELETE /api/v1/cart/:itemId
// ─────────────────────────────────────────
export const removeFromCart = asyncHandler(async (req, res) => {
  const { itemId } = req.params as { itemId: string };
  await cartService.removeFromCart(req.user!.id, itemId);
  sendNoContent(res);
});

// ─────────────────────────────────────────
// SAVE FOR LATER
// PATCH /api/v1/cart/:itemId/save
// ─────────────────────────────────────────
export const saveForLater = asyncHandler(async (req, res) => {
  const { itemId } = req.params as { itemId: string };
  await cartService.saveForLater(req.user!.id, itemId);
  sendSuccess(res, "Item saved for later", null);
});

// ─────────────────────────────────────────
// MOVE TO CART
// PATCH /api/v1/cart/:itemId/move-to-cart
// ─────────────────────────────────────────
export const moveToCart = asyncHandler(async (req, res) => {
  const { itemId } = req.params as { itemId: string };
  await cartService.moveToCart(req.user!.id, itemId);
  sendSuccess(res, "Item moved to cart", null);
});

// ─────────────────────────────────────────
// CLEAR CART
// DELETE /api/v1/cart
// ─────────────────────────────────────────
export const clearCart = asyncHandler(async (req, res) => {
  await cartService.clearCart(req.user!.id);
  sendNoContent(res);
});