// src/modules/upload/upload.routes.ts

import { Router } from "express";
import * as uploadController from "./upload.controller.js";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { authorizeAdmin } from "../../middlewares/role.middleware.js";
import {
  uploadSingle,
  uploadMultiple,
} from "../../middlewares/upload.middleware.js";

const router = Router();

// all upload routes — admin only
router.post(
  "/single",
  authenticate,
  authorizeAdmin,
  uploadSingle, // multer processes file first
  uploadController.uploadSingleImage,
);

router.post(
  "/multiple",
  authenticate,
  authorizeAdmin,
  uploadMultiple,
  uploadController.uploadMultipleImages,
);

export default router;
