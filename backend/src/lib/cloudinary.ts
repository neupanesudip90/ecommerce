// src/lib/cloudinary.ts

import { v2 as cloudinary } from "cloudinary";
import "../config/cloudinary.js";

export type UploadFolder =
  | "ecobazar/products"
  | "ecobazar/categories"
  | "ecobazar/brands"
  | "ecobazar/avatars";

// ─────────────────────────────────────────
// UPLOAD FROM BUFFER
// Sharp gives us a buffer
// upload directly to Cloudinary
// no base64 conversion needed — more efficient
// ─────────────────────────────────────────
export const uploadFromBuffer = async (
  buffer: Buffer,
  folder: UploadFolder,
): Promise<{ url: string; publicId: string }> => {
  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: "image",
        // already WebP from Sharp — no extra transformation needed
      },
      (error, result) => {
        if (error || !result) {
          reject(error || new Error("Cloudinary upload failed"));
          return;
        }
        resolve({
          url: result.secure_url,
          publicId: result.public_id,
        });
      },
    );

    // pipe buffer into upload stream
    uploadStream.end(buffer);
  });
};

// ─────────────────────────────────────────
// UPLOAD MULTIPLE FROM BUFFERS
// ─────────────────────────────────────────
export const uploadMultipleFromBuffers = async (
  buffers: Buffer[],
  folder: UploadFolder,
): Promise<{ url: string; publicId: string }[]> => {
  return Promise.all(buffers.map((buffer) => uploadFromBuffer(buffer, folder)));
};

// ─────────────────────────────────────────
// DELETE IMAGE
// ─────────────────────────────────────────
export const deleteImage = async (publicId: string): Promise<void> => {
  await cloudinary.uploader.destroy(publicId);
};

// ─────────────────────────────────────────
// DELETE MULTIPLE
// ─────────────────────────────────────────
export const deleteMultipleImages = async (
  publicIds: string[],
): Promise<void> => {
  await Promise.all(publicIds.map((id) => deleteImage(id)));
};
