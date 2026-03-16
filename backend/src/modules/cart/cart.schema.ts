// src/modules/cart/cart.schema.ts

import { z } from "zod";

// ─────────────────────────────────────────
// ADD TO CART
// ─────────────────────────────────────────
export const addToCartSchema = z.object({
  body: z.object({
    variantId: z.uuid("Variant ID must be a valid UUID"),
    quantity: z
      .number({ error: "Quantity is required" })
      .int("Quantity must be a whole number")
      .positive("Quantity must be at least 1")
      .max(100, "Cannot add more than 100 of the same item"),
  }),
});

// ─────────────────────────────────────────
// UPDATE CART ITEM QUANTITY
// ─────────────────────────────────────────
export const updateCartItemSchema = z.object({
  params: z.object({
    itemId: z.uuid("Cart item ID must be a valid UUID"),
  }),
  body: z.object({
    quantity: z
      .number({ error: "Quantity is required" })
      .int("Quantity must be a whole number")
      .positive("Quantity must be at least 1")
      .max(100, "Cannot add more than 100 of the same item"),
  }),
});

// ─────────────────────────────────────────
// REMOVE CART ITEM
// ─────────────────────────────────────────
export const cartItemIdSchema = z.object({
  params: z.object({
    itemId: z.uuid("Cart item ID must be a valid UUID"),
  }),
});

// ─────────────────────────────────────────
// SAVE FOR LATER / MOVE TO CART
// ─────────────────────────────────────────
export const saveForLaterSchema = z.object({
  params: z.object({
    itemId: z.uuid("Cart item ID must be a valid UUID"),
  }),
});

// ─────────────────────────────────────────
// INFERRED TYPES
// ─────────────────────────────────────────
export type AddToCartInput = z.infer<typeof addToCartSchema>["body"];
export type UpdateCartItemInput = z.infer<typeof updateCartItemSchema
>["body"];