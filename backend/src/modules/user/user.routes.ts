// src/modules/user/user.routes.ts

import { Router } from "express";
import * as userController from "./user.controller.js";
import { validate } from "../../middlewares/validate.middleware.js";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { authorizeAdmin } from "../../middlewares/role.middleware.js";
import {
  updateProfileSchema,
  changePasswordSchema,
  createAddressSchema,
  updateAddressSchema,
  addressIdSchema,
  userIdSchema,
  getUsersSchema,
} from "./user.schema.js";

const router = Router();

// ─────────────────────────────────────────
// MY PROFILE ROUTES — authenticated user
// ─────────────────────────────────────────
router.get("/me", authenticate, userController.getMyProfile);

router.patch(
  "/me",
  authenticate,
  validate(updateProfileSchema),
  userController.updateMyProfile,
);

router.patch(
  "/me/password",
  authenticate,
  validate(changePasswordSchema),
  userController.changePassword,
);

// ─────────────────────────────────────────
// ADDRESS ROUTES — authenticated user
// ─────────────────────────────────────────
router.get("/me/addresses", authenticate, userController.getMyAddresses);

router.get(
  "/me/addresses/:addressId",
  authenticate,
  validate(addressIdSchema),
  userController.getAddressById,
);

router.post(
  "/me/addresses",
  authenticate,
  validate(createAddressSchema),
  userController.createAddress,
);

router.patch(
  "/me/addresses/:addressId",
  authenticate,
  validate(updateAddressSchema),
  userController.updateAddress,
);

router.delete(
  "/me/addresses/:addressId",
  authenticate,
  validate(addressIdSchema),
  userController.deleteAddress,
);

router.patch(
  "/me/addresses/:addressId/default",
  authenticate,
  validate(addressIdSchema),
  userController.setDefaultAddress,
);

// ─────────────────────────────────────────
// ADMIN ROUTES
// ─────────────────────────────────────────
router.get(
  "/",
  authenticate,
  authorizeAdmin,
  validate(getUsersSchema),
  userController.getAllUsers,
);

router.get(
  "/:id",
  authenticate,
  authorizeAdmin,
  validate(userIdSchema),
  userController.getUserById,
);

router.patch(
  "/:id/deactivate",
  authenticate,
  authorizeAdmin,
  validate(userIdSchema),
  userController.deactivateUser,
);

router.patch(
  "/:id/activate",
  authenticate,
  authorizeAdmin,
  validate(userIdSchema),
  userController.activateUser,
);

export default router;
