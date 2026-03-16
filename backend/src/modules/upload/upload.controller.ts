// src/modules/upload/upload.controller.ts

import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import { BadRequestError } from "../../utils/apiError.js";
import * as uploadService from "./upload.service.js";
import type { UploadFolder } from "../../lib/cloudinary.js";
import type { ImageType } from "../../lib/imageProcessor.js";

// ─────────────────────────────────────────
// UPLOAD SINGLE IMAGE
// POST /api/v1/upload/single
// query: folder, type
// ─────────────────────────────────────────
export const uploadSingleImage = asyncHandler(async (req, res) => {
  const file = req.file;

  if (!file) {
    throw new BadRequestError("No image file provided");
  }

  const folder = (req.query.folder as UploadFolder) || "ecobazar/products";
  const imageType = (req.query.type as ImageType) || "product";

  const result = await uploadService.uploadSingleImage(
    file,
    folder,
    imageType
  );

  sendSuccess(res, "Image uploaded successfully", {
    url: result.url,
    publicId: result.publicId,
  });
});

// ─────────────────────────────────────────
// UPLOAD MULTIPLE IMAGES
// POST /api/v1/upload/multiple
// ─────────────────────────────────────────
export const uploadMultipleImages = asyncHandler(async (req, res) => {
  const files = req.files as Express.Multer.File[];

  if (!files || files.length === 0) {
    throw new BadRequestError("No image files provided");
  }

  const folder = (req.query.folder as UploadFolder) || "ecobazar/products";
  const imageType = (req.query.type as ImageType) || "product";

  const results = await uploadService.uploadMultipleImageFiles(
    files,
    folder,
    imageType
  );

  sendSuccess(res, "Images uploaded successfully", {
    images: results,
    count: results.length,
  });
});
