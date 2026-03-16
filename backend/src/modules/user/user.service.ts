// src/modules/user/user.service.ts

import bcrypt from "bcryptjs";
import { prisma } from "../../config/db.js";
import {
  NotFoundError,
  BadRequestError,
  ConflictError,
} from "../../utils/apiError.js";
import { deleteImage } from "../../lib/cloudinary.js";
import type {
  UpdateProfileInput,
  ChangePasswordInput,
  CreateAddressInput,
  UpdateAddressInput,
  GetUsersInput,
} from "./user.schema.js";

// ─────────────────────────────────────────
// GET MY PROFILE
// ─────────────────────────────────────────
export const getProfile = async (userId: string) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      role: true,
      avatar: true,
      isVerified: true,
      createdAt: true,
      // include auth providers to show login methods
      authProviders: {
        select: {
          provider: true,
          createdAt: true,
        },
      },
    },
  });

  if (!user) {
    throw new NotFoundError("User not found");
  }

  return user;
};

// ─────────────────────────────────────────
// UPDATE PROFILE
// ─────────────────────────────────────────
export const updateProfile = async (
  userId: string,
  data: UpdateProfileInput,
) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
  });

  if (!user) {
    throw new NotFoundError("User not found");
  }

  // check phone not taken by another user
  if (data.phone && data.phone !== user.phone) {
    const phoneTaken = await prisma.user.findUnique({
      where: { phone: data.phone },
    });

    if (phoneTaken) {
      throw new ConflictError(
        "Phone number already in use — please use a different number",
      );
    }
  }

  // if avatar is being changed — delete old one from cloudinary
  if (data.avatar && data.avatar !== user.avatar && user.avatar) {
    // extract publicId from old avatar URL
    // cloudinary URL format: .../upload/v123/ecobazar/avatars/abc123.webp
    const parts = user.avatar.split("/");
    const publicIdWithExt = parts.slice(parts.indexOf("ecobazar")).join("/");
    const publicId = publicIdWithExt.replace(/\.[^/.]+$/, ""); // remove extension

    await deleteImage(publicId);
  }

  const updated = await prisma.user.update({
    where: { id: userId },
    data: {
      ...(data.name && { name: data.name }),
      ...(data.phone !== undefined && { phone: data.phone }),
      ...(data.avatar !== undefined && { avatar: data.avatar }),
    },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      avatar: true,
      role: true,
      isVerified: true,
    },
  });

  return updated;
};

// ─────────────────────────────────────────
// CHANGE PASSWORD
// ─────────────────────────────────────────
export const changePassword = async (
  userId: string,
  data: ChangePasswordInput,
) => {
  // get user with email auth provider
  const authProvider = await prisma.authProvider.findUnique({
    where: {
      userId_provider: {
        userId,
        provider: "EMAIL",
      },
    },
  });

  if (!authProvider?.passwordHash) {
    throw new BadRequestError(
      "This account uses Google login — password cannot be changed",
    );
  }

  // verify current password
  const isPasswordValid = await bcrypt.compare(
    data.currentPassword,
    authProvider.passwordHash,
  );

  if (!isPasswordValid) {
    throw new BadRequestError("Current password is incorrect");
  }

  // hash new password
  const newPasswordHash = await bcrypt.hash(data.newPassword, 12);

  // update password
  await prisma.authProvider.update({
    where: {
      userId_provider: {
        userId,
        provider: "EMAIL",
      },
    },
    data: { passwordHash: newPasswordHash },
  });
};

// ─────────────────────────────────────────
// GET ALL ADDRESSES
// ─────────────────────────────────────────
export const getAddresses = async (userId: string) => {
  const addresses = await prisma.address.findMany({
    where: { userId },
    orderBy: [
      { isDefault: "desc" }, // default address first
      { createdAt: "desc" },
    ],
  });

  return addresses;
};

// ─────────────────────────────────────────
// GET ADDRESS BY ID
// ─────────────────────────────────────────
export const getAddressById = async (userId: string, addressId: string) => {
  const address = await prisma.address.findUnique({
    where: { id: addressId },
  });

  if (!address) {
    throw new NotFoundError("Address not found");
  }

  // ensure address belongs to this user
  if (address.userId !== userId) {
    throw new NotFoundError("Address not found");
  }

  return address;
};

// ─────────────────────────────────────────
// CREATE ADDRESS
// ─────────────────────────────────────────
export const createAddress = async (
  userId: string,
  data: CreateAddressInput,
) => {
  // max 10 addresses per user
  const addressCount = await prisma.address.count({
    where: { userId },
  });

  if (addressCount >= 10) {
    throw new BadRequestError(
      "Maximum 10 addresses allowed — please delete an existing address first",
    );
  }

  // if this is set as default — remove default from others
  if (data.isDefault) {
    await prisma.address.updateMany({
      where: { userId },
      data: { isDefault: false },
    });
  }

  // if this is first address — auto set as default
  const isFirstAddress = addressCount === 0;

  const address = await prisma.address.create({
    data: {
      userId,
      label: data.label,
      fullName: data.fullName,
      phone: data.phone,
      addressLine1: data.addressLine1,
      addressLine2: data.addressLine2,
      city: data.city,
      state: data.state,
      country: data.country,
      postalCode: data.postalCode,
      isDefault: data.isDefault || isFirstAddress,
    },
  });

  return address;
};

// ─────────────────────────────────────────
// UPDATE ADDRESS
// ─────────────────────────────────────────
export const updateAddress = async (
  userId: string,
  addressId: string,
  data: UpdateAddressInput,
) => {
  const address = await prisma.address.findUnique({
    where: { id: addressId },
  });

  if (!address) {
    throw new NotFoundError("Address not found");
  }

  if (address.userId !== userId) {
    throw new NotFoundError("Address not found");
  }

  // if setting as default — remove default from others
  if (data.isDefault) {
    await prisma.address.updateMany({
      where: {
        userId,
        NOT: { id: addressId },
      },
      data: { isDefault: false },
    });
  }

  const updated = await prisma.address.update({
    where: { id: addressId },
    data: {
      ...(data.label !== undefined && { label: data.label }),
      ...(data.fullName && { fullName: data.fullName }),
      ...(data.phone && { phone: data.phone }),
      ...(data.addressLine1 && { addressLine1: data.addressLine1 }),
      ...(data.addressLine2 !== undefined && {
        addressLine2: data.addressLine2,
      }),
      ...(data.city && { city: data.city }),
      ...(data.state && { state: data.state }),
      ...(data.country && { country: data.country }),
      ...(data.postalCode && { postalCode: data.postalCode }),
      ...(data.isDefault !== undefined && { isDefault: data.isDefault }),
    },
  });

  return updated;
};

// ─────────────────────────────────────────
// DELETE ADDRESS
// ─────────────────────────────────────────
export const deleteAddress = async (userId: string, addressId: string) => {
  const address = await prisma.address.findUnique({
    where: { id: addressId },
  });

  if (!address) {
    throw new NotFoundError("Address not found");
  }

  if (address.userId !== userId) {
    throw new NotFoundError("Address not found");
  }

  await prisma.address.delete({ where: { id: addressId } });

  // if deleted address was default
  // auto set newest remaining address as default
  if (address.isDefault) {
    const nextAddress = await prisma.address.findFirst({
      where: { userId },
      orderBy: { createdAt: "desc" },
    });

    if (nextAddress) {
      await prisma.address.update({
        where: { id: nextAddress.id },
        data: { isDefault: true },
      });
    }
  }
};

// ─────────────────────────────────────────
// SET DEFAULT ADDRESS
// ─────────────────────────────────────────
export const setDefaultAddress = async (userId: string, addressId: string) => {
  const address = await prisma.address.findUnique({
    where: { id: addressId },
  });

  if (!address) {
    throw new NotFoundError("Address not found");
  }

  if (address.userId !== userId) {
    throw new NotFoundError("Address not found");
  }

  // remove default from all then set on selected
  await prisma.$transaction(async (tx) => {
    await tx.address.updateMany({
      where: { userId },
      data: { isDefault: false },
    });

    await tx.address.update({
      where: { id: addressId },
      data: { isDefault: true },
    });
  });
};

// ─────────────────────────────────────────
// GET ALL USERS — admin
// ─────────────────────────────────────────
export const getAllUsers = async (filters: GetUsersInput) => {
  const { page, limit, search, role, isActive } = filters;
  const skip = (page - 1) * limit;

  const where = {
    ...(role && { role }),
    ...(isActive !== undefined && { isActive }),
    ...(search && {
      OR: [
        { name: { contains: search, mode: "insensitive" as const } },
        { email: { contains: search, mode: "insensitive" as const } },
        { phone: { contains: search, mode: "insensitive" as const } },
      ],
    }),
  };

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        avatar: true,
        isActive: true,
        isVerified: true,
        createdAt: true,
        _count: {
          select: { orders: true },
        },
      },
    }),
    prisma.user.count({ where }),
  ]);

  return { users, total };
};

// ─────────────────────────────────────────
// GET USER BY ID — admin
// ─────────────────────────────────────────
export const getUserById = async (id: string) => {
  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      role: true,
      avatar: true,
      isActive: true,
      isVerified: true,
      createdAt: true,
      updatedAt: true,
      addresses: true,
      authProviders: {
        select: {
          provider: true,
          createdAt: true,
        },
      },
      _count: {
        select: {
          orders: true,
          sessions: true,
        },
      },
    },
  });

  if (!user) {
    throw new NotFoundError("User not found");
  }

  return user;
};

// ─────────────────────────────────────────
// DEACTIVATE USER — admin
// ─────────────────────────────────────────
export const deactivateUser = async (id: string) => {
  const user = await prisma.user.findUnique({
    where: { id },
  });

  if (!user) {
    throw new NotFoundError("User not found");
  }

  if (!user.isActive) {
    throw new BadRequestError("User is already deactivated");
  }

  // deactivate and delete all sessions
  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id },
      data: { isActive: false },
    });

    // force logout all devices
    await tx.session.deleteMany({
      where: { userId: id },
    });
  });
};

// ─────────────────────────────────────────
// ACTIVATE USER — admin
// ─────────────────────────────────────────
export const activateUser = async (id: string) => {
  const user = await prisma.user.findUnique({
    where: { id },
  });

  if (!user) {
    throw new NotFoundError("User not found");
  }

  if (user.isActive) {
    throw new BadRequestError("User is already active");
  }

  await prisma.user.update({
    where: { id },
    data: { isActive: true },
  });
};
