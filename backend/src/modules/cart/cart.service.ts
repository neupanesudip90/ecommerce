// src/modules/cart/cart.service.ts

import { prisma } from "../../config/db.js";
import { NotFoundError, BadRequestError } from "../../utils/apiError.js";
import {
  reserveStock,
  releaseReservedStock,
} from "../inventory/inventory.service.js";
import type { AddToCartInput, UpdateCartItemInput } from "./cart.schema.js";

// ─────────────────────────────────────────
// HELPER — GET OR CREATE ACTIVE CART
// every user has one active cart at a time
// ─────────────────────────────────────────
const getOrCreateCart = async (userId: string) => {
  // find existing active cart
  let cart = await prisma.cart.findFirst({
    where: {
      userId,
      status: "ACTIVE",
    },
  });

  // create new cart if none exists
  if (!cart) {
    cart = await prisma.cart.create({
      data: {
        userId,
        status: "ACTIVE",
      },
    });
  }

  return cart;
};

// ─────────────────────────────────────────
// GET CART
// returns cart with all items and live prices
// ─────────────────────────────────────────
export const getCart = async (userId: string) => {
  const cart = await prisma.cart.findFirst({
    where: {
      userId,
      status: "ACTIVE",
    },
    include: {
      items: {
        where: { savedForLater: false }, // only active items
        include: {
          variant: {
            select: {
              id: true,
              sku: true,
              size: true,
              color: true,
              colorHex: true,
              price: true, // live price — always current
              compareAtPrice: true,
              isActive: true,
              product: {
                select: {
                  id: true,
                  name: true,
                  slug: true,
                  isActive: true,
                },
              },
              images: {
                where: { isPrimary: true },
                select: {
                  imageUrl: true,
                  altText: true,
                },
                take: 1,
              },
              inventory: {
                select: {
                  quantity: true,
                  reservedQuantity: true,
                },
              },
            },
          },
        },
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!cart) {
    // return empty cart structure if no cart exists
    return {
      id: null,
      items: [],
      savedItems: [],
      summary: {
        subtotal: 0,
        totalItems: 0,
        totalQuantity: 0,
      },
    };
  }

  // get saved for later items separately
  const savedItems = await prisma.cartItem.findMany({
    where: {
      cartId: cart.id,
      savedForLater: true,
    },
    include: {
      variant: {
        select: {
          id: true,
          sku: true,
          size: true,
          color: true,
          price: true,
          product: {
            select: {
              id: true,
              name: true,
              slug: true,
            },
          },
          images: {
            where: { isPrimary: true },
            select: { imageUrl: true, altText: true },
            take: 1,
          },
        },
      },
    },
  });

  // calculate cart summary
  const summary = cart.items.reduce(
    (acc, item) => {
      const price = Number(item.variant.price);
      acc.subtotal += price * item.quantity;
      acc.totalItems += 1;
      acc.totalQuantity += item.quantity;
      return acc;
    },
    { subtotal: 0, totalItems: 0, totalQuantity: 0 },
  );

  return {
    id: cart.id,
    items: cart.items.map((item) => ({
      ...item,
      availableStock: Math.max(
        0,
        (item.variant.inventory?.quantity ?? 0) -
          (item.variant.inventory?.reservedQuantity ?? 0),
      ),
      // warn if price changed since adding to cart
      // (we dont store price in cart — always live)
    })),
    savedItems,
    summary: {
      ...summary,
      subtotal: Number(summary.subtotal.toFixed(2)),
    },
  };
};

// ─────────────────────────────────────────
// ADD TO CART
// ─────────────────────────────────────────
export const addToCart = async (userId: string, data: AddToCartInput) => {
  const { variantId, quantity } = data;

  // check variant exists and is active
  const variant = await prisma.productVariant.findUnique({
    where: { id: variantId },
    include: {
      product: {
        select: { isActive: true, deletedAt: true },
      },
      inventory: {
        select: {
          quantity: true,
          reservedQuantity: true,
        },
      },
    },
  });

  if (!variant) {
    throw new NotFoundError("Product variant not found");
  }

  if (
    !variant.isActive ||
    !variant.product.isActive ||
    variant.product.deletedAt
  ) {
    throw new BadRequestError("This product is no longer available");
  }

  // check stock availability
  const availableStock = Math.max(
    0,
    (variant.inventory?.quantity ?? 0) -
      (variant.inventory?.reservedQuantity ?? 0),
  );

  if (availableStock === 0) {
    throw new BadRequestError("This item is out of stock");
  }

  // get or create active cart
  const cart = await getOrCreateCart(userId);

  // check if variant already in cart
  const existingItem = await prisma.cartItem.findUnique({
    where: {
      cartId_variantId: {
        cartId: cart.id,
        variantId,
      },
    },
  });

  if (existingItem) {
    // variant already in cart — update quantity
    const newQuantity = existingItem.savedForLater
      ? quantity // if saved for later — just set quantity
      : existingItem.quantity + quantity;

    // check total quantity doesn't exceed stock
    if (!existingItem.savedForLater && newQuantity > availableStock) {
      throw new BadRequestError(
        `Only ${availableStock} units available — you already have ${existingItem.quantity} in your cart`,
      );
    }

    // update quantity and move back to cart if saved
    const updated = await prisma.cartItem.update({
      where: { id: existingItem.id },
      data: {
        quantity: newQuantity,
        savedForLater: false, // move back to active cart
      },
    });

    // reserve additional stock
    if (!existingItem.savedForLater) {
      await reserveStock(variantId, quantity);
    } else {
      await reserveStock(variantId, newQuantity);
    }

    return updated;
  }

  // check requested quantity doesn't exceed stock
  if (quantity > availableStock) {
    throw new BadRequestError(`Only ${availableStock} units available`);
  }

  // add new item to cart
  const cartItem = await prisma.cartItem.create({
    data: {
      cartId: cart.id,
      variantId,
      quantity,
      savedForLater: false,
    },
  });

  // reserve stock
  await reserveStock(variantId, quantity);

  return cartItem;
};

// ─────────────────────────────────────────
// UPDATE CART ITEM QUANTITY
// ─────────────────────────────────────────
export const updateCartItem = async (
  userId: string,
  itemId: string,
  data: UpdateCartItemInput,
) => {
  // get cart item
  const item = await prisma.cartItem.findUnique({
    where: { id: itemId },
    include: {
      cart: true,
      variant: {
        include: {
          inventory: {
            select: {
              quantity: true,
              reservedQuantity: true,
            },
          },
        },
      },
    },
  });

  if (!item) {
    throw new NotFoundError("Cart item not found");
  }

  // ensure item belongs to user cart
  if (item.cart.userId !== userId) {
    throw new NotFoundError("Cart item not found");
  }

  if (item.savedForLater) {
    throw new BadRequestError(
      "Cannot update quantity of saved items — move to cart first",
    );
  }

  const availableStock = Math.max(
    0,
    (item.variant.inventory?.quantity ?? 0) -
      (item.variant.inventory?.reservedQuantity ?? 0),
  );

  // available stock + currently reserved by this item
  const maxAllowed = availableStock + item.quantity;

  if (data.quantity > maxAllowed) {
    throw new BadRequestError(`Only ${maxAllowed} units available`);
  }

  // adjust reservation
  const quantityDiff = data.quantity - item.quantity;

  if (quantityDiff > 0) {
    // increasing quantity — reserve more
    await reserveStock(item.variantId, quantityDiff);
  } else if (quantityDiff < 0) {
    // decreasing quantity — release some reservation
    await releaseReservedStock(item.variantId, Math.abs(quantityDiff));
  }

  const updated = await prisma.cartItem.update({
    where: { id: itemId },
    data: { quantity: data.quantity },
  });

  return updated;
};

// ─────────────────────────────────────────
// REMOVE FROM CART
// ─────────────────────────────────────────
export const removeFromCart = async (userId: string, itemId: string) => {
  const item = await prisma.cartItem.findUnique({
    where: { id: itemId },
    include: { cart: true },
  });

  if (!item) {
    throw new NotFoundError("Cart item not found");
  }

  if (item.cart.userId !== userId) {
    throw new NotFoundError("Cart item not found");
  }

  // release reserved stock if not saved for later
  if (!item.savedForLater) {
    await releaseReservedStock(item.variantId, item.quantity);
  }

  await prisma.cartItem.delete({ where: { id: itemId } });
};

// ─────────────────────────────────────────
// SAVE FOR LATER
// moves item out of cart into saved list
// ─────────────────────────────────────────
export const saveForLater = async (userId: string, itemId: string) => {
  const item = await prisma.cartItem.findUnique({
    where: { id: itemId },
    include: { cart: true },
  });

  if (!item) {
    throw new NotFoundError("Cart item not found");
  }

  if (item.cart.userId !== userId) {
    throw new NotFoundError("Cart item not found");
  }

  if (item.savedForLater) {
    throw new BadRequestError("Item is already saved for later");
  }

  // release reserved stock — item no longer in active cart
  await releaseReservedStock(item.variantId, item.quantity);

  await prisma.cartItem.update({
    where: { id: itemId },
    data: { savedForLater: true },
  });
};

// ─────────────────────────────────────────
// MOVE TO CART
// moves saved item back to active cart
// ─────────────────────────────────────────
export const moveToCart = async (userId: string, itemId: string) => {
  const item = await prisma.cartItem.findUnique({
    where: { id: itemId },
    include: {
      cart: true,
      variant: {
        include: {
          inventory: {
            select: {
              quantity: true,
              reservedQuantity: true,
            },
          },
        },
      },
    },
  });

  if (!item) {
    throw new NotFoundError("Cart item not found");
  }

  if (item.cart.userId !== userId) {
    throw new NotFoundError("Cart item not found");
  }

  if (!item.savedForLater) {
    throw new BadRequestError("Item is already in cart");
  }

  // check stock available
  const availableStock = Math.max(
    0,
    (item.variant.inventory?.quantity ?? 0) -
      (item.variant.inventory?.reservedQuantity ?? 0),
  );

  if (availableStock < item.quantity) {
    throw new BadRequestError(
      availableStock === 0
        ? "This item is out of stock"
        : `Only ${availableStock} units available`,
    );
  }

  // reserve stock again
  await reserveStock(item.variantId, item.quantity);

  await prisma.cartItem.update({
    where: { id: itemId },
    data: { savedForLater: false },
  });
};

// ─────────────────────────────────────────
// CLEAR CART
// removes all items from cart
// ─────────────────────────────────────────
export const clearCart = async (userId: string) => {
  const cart = await prisma.cart.findFirst({
    where: { userId, status: "ACTIVE" },
    include: {
      items: {
        where: { savedForLater: false },
        select: {
          variantId: true,
          quantity: true,
        },
      },
    },
  });

  if (!cart) return;

  // release all reserved stock
  await Promise.all(
    cart.items.map((item) =>
      releaseReservedStock(item.variantId, item.quantity),
    ),
  );

  // delete all cart items
  await prisma.cartItem.deleteMany({
    where: { cartId: cart.id },
  });
};

// ─────────────────────────────────────────
// GET CART ITEM COUNT
// for navbar badge
// ─────────────────────────────────────────
export const getCartCount = async (userId: string) => {
  const cart = await prisma.cart.findFirst({
    where: { userId, status: "ACTIVE" },
    select: { id: true },
  });

  if (!cart) return { count: 0 };

  const count = await prisma.cartItem.aggregate({
    where: {
      cartId: cart.id,
      savedForLater: false,
    },
    _sum: { quantity: true },
  });

  return { count: count._sum.quantity ?? 0 };
};
