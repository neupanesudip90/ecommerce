// src/modules/upload/upload.service.ts

import {
  processImage,
  processMultipleImages,
} from "../../lib/imageProcessor.js";
import {
  uploadFromBuffer,
  uploadMultipleFromBuffers,
  deleteImage,
} from "../../lib/cloudinary.js";
import { BadRequestError } from "../../utils/apiError.js";
import type { UploadFolder } from "../../lib/cloudinary.js";
import type { ImageType } from "../../lib/imageProcessor.js";

// ─────────────────────────────────────────
// UPLOAD SINGLE IMAGE
// multer → Sharp → Cloudinary
// ─────────────────────────────────────────
export const uploadSingleImage = async (
  file: Express.Multer.File,
  folder: UploadFolder,
  imageType: ImageType = "product",
): Promise<{ url: string; publicId: string }> => {
  if (!file) {
    throw new BadRequestError("No image file provided");
  }

  // step 1 — compress and resize with Sharp
  const processedBuffer = await processImage(file.buffer, imageType);

  // step 2 — upload processed buffer to Cloudinary
  const result = await uploadFromBuffer(processedBuffer, folder);

  return result;
};

// ─────────────────────────────────────────
// UPLOAD MULTIPLE IMAGES
// ─────────────────────────────────────────
export const uploadMultipleImageFiles = async (
  files: Express.Multer.File[],
  folder: UploadFolder,
  imageType: ImageType = "product",
): Promise<{ url: string; publicId: string }[]> => {
  if (!files || files.length === 0) {
    throw new BadRequestError("No image files provided");
  }

  // step 1 — process all images with Sharp in parallel
  const processedBuffers = await processMultipleImages(
    files.map((f) => f.buffer),
    imageType,
  );

  // step 2 — upload all to Cloudinary in parallel
  const results = await uploadMultipleFromBuffers(processedBuffers, folder);

  return results;
};

// ─────────────────────────────────────────
// DELETE IMAGE
// ─────────────────────────────────────────
export const deleteUploadedImage = async (publicId: string): Promise<void> => {
  await deleteImage(publicId);
};
