// src/modules/user/user.controller.ts

import { asyncHandler } from "../../utils/asyncHandler.js";
import {
  sendSuccess,
  sendCreated,
  sendPaginated,
  sendNoContent,
} from "../../utils/apiResponse.js";
import * as userService from "./user.service.js";
import type { GetUsersInput } from "./user.schema.js";

// ─────────────────────────────────────────
// GET MY PROFILE
// GET /api/v1/users/me
// ─────────────────────────────────────────
export const getMyProfile = asyncHandler(async (req, res) => {
  const profile = await userService.getProfile(req.user!.id);
  sendSuccess(res, "Profile fetched successfully", profile);
});

// ─────────────────────────────────────────
// UPDATE PROFILE
// PATCH /api/v1/users/me
// ─────────────────────────────────────────
export const updateMyProfile = asyncHandler(async (req, res) => {
  const profile = await userService.updateProfile(
    req.user!.id,
    req.body
  );
  sendSuccess(res, "Profile updated successfully", profile);
});

// ─────────────────────────────────────────
// CHANGE PASSWORD
// PATCH /api/v1/users/me/password
// ─────────────────────────────────────────
export const changePassword = asyncHandler(async (req, res) => {
  await userService.changePassword(req.user!.id, req.body);
  sendSuccess(res, "Password changed successfully", null);
});

// ─────────────────────────────────────────
// GET MY ADDRESSES
// GET /api/v1/users/me/addresses
// ─────────────────────────────────────────
export const getMyAddresses = asyncHandler(async (req, res) => {
  const addresses = await userService.getAddresses(req.user!.id);
  sendSuccess(res, "Addresses fetched successfully", addresses);
});

// ─────────────────────────────────────────
// GET ADDRESS BY ID
// GET /api/v1/users/me/addresses/:addressId
// ─────────────────────────────────────────
export const getAddressById = asyncHandler(async (req, res) => {
  const { addressId } = req.params as { addressId: string };
  const address = await userService.getAddressById(
    req.user!.id,
    addressId
  );
  sendSuccess(res, "Address fetched successfully", address);
});

// ─────────────────────────────────────────
// CREATE ADDRESS
// POST /api/v1/users/me/addresses
// ─────────────────────────────────────────
export const createAddress = asyncHandler(async (req, res) => {
  const address = await userService.createAddress(
    req.user!.id,
    req.body
  );
  sendCreated(res, "Address created successfully", address);
});

// ─────────────────────────────────────────
// UPDATE ADDRESS
// PATCH /api/v1/users/me/addresses/:addressId
// ─────────────────────────────────────────
export const updateAddress = asyncHandler(async (req, res) => {
  const { addressId } = req.params as { addressId: string };
  const address = await userService.updateAddress(
    req.user!.id,
    addressId,
    req.body
  );
  sendSuccess(res, "Address updated successfully", address);
});

// ─────────────────────────────────────────
// DELETE ADDRESS
// DELETE /api/v1/users/me/addresses/:addressId
// ─────────────────────────────────────────
export const deleteAddress = asyncHandler(async (req, res) => {
  const { addressId } = req.params as { addressId: string };
  await userService.deleteAddress(req.user!.id, addressId);
  sendNoContent(res);
});

// ─────────────────────────────────────────
// SET DEFAULT ADDRESS
// PATCH /api/v1/users/me/addresses/:addressId/default
// ─────────────────────────────────────────
export const setDefaultAddress = asyncHandler(async (req, res) => {
  const { addressId } = req.params as { addressId: string };
  await userService.setDefaultAddress(req.user!.id, addressId);
  sendSuccess(res, "Default address updated successfully", null);
});

// ─────────────────────────────────────────
// ADMIN — GET ALL USERS
// GET /api/v1/users
// ─────────────────────────────────────────
export const getAllUsers = asyncHandler(async (req, res) => {
  const filters = req.query as unknown as GetUsersInput;
  const { users, total } = await userService.getAllUsers(filters);

  const { page, limit } = filters;
  const totalPages = Math.ceil(total / limit);

  sendPaginated(res, "Users fetched successfully", users, {
    total,
    page,
    limit,
    totalPages,
    hasNextPage: page < totalPages,
    hasPrevPage: page > 1,
  });
});

// ─────────────────────────────────────────
// ADMIN — GET USER BY ID
// GET /api/v1/users/:id
// ─────────────────────────────────────────
export const getUserById = asyncHandler(async (req, res) => {
  const { id } = req.params as { id: string };
  const user = await userService.getUserById(id);
  sendSuccess(res, "User fetched successfully", user);
});

// ─────────────────────────────────────────
// ADMIN — DEACTIVATE USER
// PATCH /api/v1/users/:id/deactivate
// ─────────────────────────────────────────
export const deactivateUser = asyncHandler(async (req, res) => {
  const { id } = req.params as { id: string };
  await userService.deactivateUser(id);
  sendSuccess(res, "User deactivated successfully", null);
});

// ─────────────────────────────────────────
// ADMIN — ACTIVATE USER
// PATCH /api/v1/users/:id/activate
// ─────────────────────────────────────────
export const activateUser = asyncHandler(async (req, res) => {
  const { id } = req.params as { id: string };
  await userService.activateUser(id);
  sendSuccess(res, "User activated successfully", null);
});