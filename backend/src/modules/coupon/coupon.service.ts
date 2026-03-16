// src/modules/coupon/coupon.service.ts

import { prisma } from "../../config/db.js";
import {
  NotFoundError,
  ConflictError,
  BadRequestError,
} from "../../utils/apiError.js";
import type {
  CreateCouponInput,
  UpdateCouponInput,
  ValidateCouponInput,
  GetCouponsInput,
} from "./coupon.schema.js";

// ─────────────────────────────────────────
// GET ALL COUPONS — admin
// ─────────────────────────────────────────
export const getAll = async (filters: GetCouponsInput) => {
  const { page, limit, search, isActive, discountType } = filters;
  const skip = (page - 1) * limit;

  const where = {
    ...(isActive !== undefined && { isActive }),
    ...(discountType && { discountType }),
    ...(search && {
      OR: [
        {
          code: {
            contains: search.toUpperCase(),
            mode: "insensitive" as const,
          },
        },
        {
          description: {
            contains: search,
            mode: "insensitive" as const,
          },
        },
      ],
    }),
  };

  const [coupons, total] = await Promise.all([
    prisma.coupon.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: "desc" },
      include: {
        restrictions: true,
        _count: {
          select: { usages: true },
        },
      },
    }),
    prisma.coupon.count({ where }),
  ]);

  const totalPages = Math.ceil(total / limit);

  return {
    coupons,
    meta: {
      total,
      page,
      limit,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    },
  };
};

// ─────────────────────────────────────────
// GET BY ID — admin
// ─────────────────────────────────────────
export const getById = async (id: string) => {
  const coupon = await prisma.coupon.findUnique({
    where: { id },
    include: {
      restrictions: true,
      usages: {
        take: 10,
        orderBy: { usedAt: "desc" },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
          order: {
            select: {
              id: true,
              total: true,
              createdAt: true,
            },
          },
        },
      },
      _count: {
        select: { usages: true },
      },
    },
  });

  if (!coupon) {
    throw new NotFoundError("Coupon not found");
  }

  return coupon;
};

// ─────────────────────────────────────────
// CREATE COUPON — admin
// ─────────────────────────────────────────
export const create = async (data: CreateCouponInput) => {
  // check code is unique
  const existing = await prisma.coupon.findUnique({
    where: { code: data.code },
  });

  if (existing) {
    throw new ConflictError(`Coupon code "${data.code}" already exists`);
  }

  // validate restriction ids exist
  if (data.appliesTo !== "ALL" && data.restrictionIds) {
    await validateRestrictionIds(data.appliesTo, data.restrictionIds);
  }

  const coupon = await prisma.$transaction(async (tx) => {
    // create coupon
    const newCoupon = await tx.coupon.create({
      data: {
        code: data.code,
        description: data.description,
        discountType: data.discountType,
        discountValue: data.discountValue,
        minOrderAmount: data.minOrderAmount,
        maxDiscountAmount: data.maxDiscountAmount,
        maxUses: data.maxUses,
        maxUsesPerUser: data.maxUsesPerUser,
        validFrom: data.validFrom,
        validUntil: data.validUntil,
        isActive: data.isActive,
        appliesTo: data.appliesTo,
      },
    });

    // create restrictions if appliesTo is not ALL
    if (data.appliesTo !== "ALL" && data.restrictionIds) {
      await tx.couponRestriction.createMany({
        data: data.restrictionIds.map((entityId) => ({
          couponId: newCoupon.id,
          entityType: data.appliesTo,
          entityId,
        })),
      });
    }

    return newCoupon;
  });

  return getById(coupon.id);
};

// ─────────────────────────────────────────
// UPDATE COUPON — admin
// ─────────────────────────────────────────
export const update = async (id: string, data: UpdateCouponInput) => {
  const existing = await prisma.coupon.findUnique({
    where: { id },
  });

  if (!existing) {
    throw new NotFoundError("Coupon not found");
  }

  // cannot update expired or fully used coupons
  if (existing.maxUses && existing.usedCount >= existing.maxUses) {
    throw new BadRequestError("Cannot update a fully used coupon");
  }

  const coupon = await prisma.coupon.update({
    where: { id },
    data: {
      ...(data.description !== undefined && {
        description: data.description,
      }),
      ...(data.minOrderAmount !== undefined && {
        minOrderAmount: data.minOrderAmount,
      }),
      ...(data.maxDiscountAmount !== undefined && {
        maxDiscountAmount: data.maxDiscountAmount,
      }),
      ...(data.maxUses !== undefined && {
        maxUses: data.maxUses,
      }),
      ...(data.maxUsesPerUser !== undefined && {
        maxUsesPerUser: data.maxUsesPerUser,
      }),
      ...(data.validUntil !== undefined && {
        validUntil: data.validUntil,
      }),
      ...(data.isActive !== undefined && {
        isActive: data.isActive,
      }),
    },
  });

  return coupon;
};

// ─────────────────────────────────────────
// DELETE COUPON — admin
// ─────────────────────────────────────────
export const remove = async (id: string) => {
  const coupon = await prisma.coupon.findUnique({
    where: { id },
    include: {
      _count: {
        select: { usages: true },
      },
    },
  });

  if (!coupon) {
    throw new NotFoundError("Coupon not found");
  }

  // cannot delete coupon that has been used
  if (coupon._count.usages > 0) {
    throw new BadRequestError(
      `Cannot delete — this coupon has been used ${coupon._count.usages} times. Deactivate it instead`,
    );
  }

  await prisma.coupon.delete({ where: { id } });
};

// ─────────────────────────────────────────
// VALIDATE COUPON — customer applies coupon
// checks all rules and returns discount amount
// ─────────────────────────────────────────
export const validate = async (data: ValidateCouponInput, userId: string) => {
  const coupon = await prisma.coupon.findUnique({
    where: { code: data.code },
    include: { restrictions: true },
  });

  // ─────────────────────────────────────
  // EXISTENCE CHECK
  // ─────────────────────────────────────
  if (!coupon) {
    throw new BadRequestError(
      "Invalid coupon code — please check and try again",
    );
  }

  // ─────────────────────────────────────
  // ACTIVE CHECK
  // ─────────────────────────────────────
  if (!coupon.isActive) {
    throw new BadRequestError("This coupon is no longer active");
  }

  // ─────────────────────────────────────
  // DATE CHECK
  // ─────────────────────────────────────
  const now = new Date();

  if (coupon.validFrom > now) {
    throw new BadRequestError(
      `This coupon is not yet active — available from ${coupon.validFrom.toLocaleDateString()}`,
    );
  }

  if (coupon.validUntil && coupon.validUntil < now) {
    throw new BadRequestError(
      `This coupon expired on ${coupon.validUntil.toLocaleDateString()}`,
    );
  }

  // ─────────────────────────────────────
  // MAX USES CHECK
  // ─────────────────────────────────────
  if (coupon.maxUses && coupon.usedCount >= coupon.maxUses) {
    throw new BadRequestError(
      "This coupon has reached its maximum number of uses",
    );
  }

  // ─────────────────────────────────────
  // PER USER USAGE CHECK
  // ─────────────────────────────────────
  const userUsageCount = await prisma.couponUsage.count({
    where: {
      couponId: coupon.id,
      userId,
    },
  });

  if (userUsageCount >= coupon.maxUsesPerUser) {
    throw new BadRequestError(
      coupon.maxUsesPerUser === 1
        ? "You have already used this coupon"
        : `You have used this coupon ${userUsageCount} times — maximum ${coupon.maxUsesPerUser} uses allowed`,
    );
  }

  // ─────────────────────────────────────
  // MINIMUM ORDER AMOUNT CHECK
  // ─────────────────────────────────────
  if (coupon.minOrderAmount && data.cartTotal < Number(coupon.minOrderAmount)) {
    const remaining = Number(coupon.minOrderAmount) - data.cartTotal;
    throw new BadRequestError(
      `Add items worth ${remaining.toFixed(2)} more to use this coupon — minimum order: ${coupon.minOrderAmount}`,
    );
  }

  // ─────────────────────────────────────
  // CALCULATE DISCOUNT
  // ─────────────────────────────────────
  let discountAmount = 0;
  let freeShipping = false;

  if (coupon.discountType === "FLAT") {
    discountAmount = Math.min(Number(coupon.discountValue), data.cartTotal);
  } else if (coupon.discountType === "PERCENTAGE") {
    const rawDiscount = (data.cartTotal * Number(coupon.discountValue)) / 100;

    discountAmount = coupon.maxDiscountAmount
      ? Math.min(rawDiscount, Number(coupon.maxDiscountAmount))
      : rawDiscount;
  } else if (coupon.discountType === "FREE_SHIPPING") {
    freeShipping = true;
    discountAmount = 0;
  }

  discountAmount = Number(discountAmount.toFixed(2));

  return {
    coupon: {
      id: coupon.id,
      code: coupon.code,
      discountType: coupon.discountType,
      discountValue: Number(coupon.discountValue),
      description: coupon.description,
    },
    discountAmount,
    freeShipping,
    finalTotal: Number((data.cartTotal - discountAmount).toFixed(2)),
    message: buildDiscountMessage(coupon, discountAmount, freeShipping),
  };
};

// ─────────────────────────────────────────
// GET COUPON USAGE STATS — admin
// ─────────────────────────────────────────
export const getUsageStats = async (id: string) => {
  const coupon = await prisma.coupon.findUnique({
    where: { id },
  });

  if (!coupon) {
    throw new NotFoundError("Coupon not found");
  }

  const [totalUsages, totalDiscount, recentUsages] = await Promise.all([
    prisma.couponUsage.count({
      where: { couponId: id },
    }),
    prisma.couponUsage.aggregate({
      where: { couponId: id },
      _sum: { discountAmount: true },
    }),
    prisma.couponUsage.findMany({
      where: { couponId: id },
      take: 5,
      orderBy: { usedAt: "desc" },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        order: {
          select: {
            id: true,
            total: true,
          },
        },
      },
    }),
  ]);

  return {
    totalUsages,
    totalDiscountGiven: Number(totalDiscount._sum.discountAmount ?? 0),
    remainingUses: coupon.maxUses ? coupon.maxUses - coupon.usedCount : null,
    usagePercentage: coupon.maxUses
      ? Number(((coupon.usedCount / coupon.maxUses) * 100).toFixed(1))
      : null,
    recentUsages,
  };
};

// ─────────────────────────────────────────
// PRIVATE HELPERS
// ─────────────────────────────────────────

// validate restriction entity ids exist in DB
const validateRestrictionIds = async (appliesTo: string, ids: string[]) => {
  if (appliesTo === "PRODUCT") {
    const products = await prisma.product.findMany({
      where: { id: { in: ids }, deletedAt: null },
      select: { id: true },
    });

    if (products.length !== ids.length) {
      throw new BadRequestError("One or more product IDs are invalid");
    }
  }

  if (appliesTo === "CATEGORY") {
    const categories = await prisma.category.findMany({
      where: { id: { in: ids } },
      select: { id: true },
    });

    if (categories.length !== ids.length) {
      throw new BadRequestError("One or more category IDs are invalid");
    }
  }

  if (appliesTo === "BRAND") {
    const brands = await prisma.brand.findMany({
      where: { id: { in: ids } },
      select: { id: true },
    });

    if (brands.length !== ids.length) {
      throw new BadRequestError("One or more brand IDs are invalid");
    }
  }
};

// build human readable discount message
const buildDiscountMessage = (
  coupon: {
    discountType: string;
    discountValue: unknown;
    maxDiscountAmount?: unknown;
  },
  discountAmount: number,
  freeShipping: boolean,
): string => {
  if (freeShipping) {
    return "Free shipping applied!";
  }

  if (coupon.discountType === "PERCENTAGE") {
    const msg = `${coupon.discountValue}% discount applied`;
    return coupon.maxDiscountAmount
      ? `${msg} (max ${coupon.maxDiscountAmount})`
      : msg;
  }

  return `Discount of ${discountAmount} applied`;
};
