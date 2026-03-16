// src/lib/imageProcessor.ts

import sharp from "sharp";

// ─────────────────────────────────────────
// IMAGE CONFIGS PER USE CASE
// different sizes for different purposes
// ─────────────────────────────────────────
export type ImageType =
  | "product" // product photos
  | "category" // category banners
  | "brand" // brand logos
  | "avatar" // user profile pictures
  | "thumbnail"; // small thumbnails

interface ImageConfig {
  width: number;
  height: number | null; // null = maintain aspect ratio
  quality: number; // 1-100
  fit: keyof sharp.FitEnum;
}

const IMAGE_CONFIGS: Record<ImageType, ImageConfig> = {
  product: {
    width: 800,
    height: 800,
    quality: 85,
    fit: "inside", // maintain aspect ratio within 800x800
  },
  category: {
    width: 1200,
    height: 400,
    quality: 85,
    fit: "cover", // crop to exact size
  },
  brand: {
    width: 400,
    height: 400,
    quality: 90,
    fit: "inside",
  },
  avatar: {
    width: 200,
    height: 200,
    quality: 90,
    fit: "cover",
  },
  thumbnail: {
    width: 200,
    height: 200,
    quality: 80,
    fit: "inside",
  },
};

// ─────────────────────────────────────────
// PROCESS SINGLE IMAGE
// input  → raw buffer from multer
// output → compressed WebP buffer
// ─────────────────────────────────────────
export const processImage = async (
  buffer: Buffer,
  type: ImageType,
): Promise<Buffer> => {
  const config = IMAGE_CONFIGS[type];

  const processed = await sharp(buffer)
    .resize({
      width: config.width,
      height: config.height ?? undefined,
      fit: config.fit,
      withoutEnlargement: true, // never upscale small images
    })
    .webp({ quality: config.quality }) // convert to WebP
    .toBuffer();

  return processed;
};

// ─────────────────────────────────────────
// PROCESS MULTIPLE IMAGES
// ─────────────────────────────────────────
export const processMultipleImages = async (
  buffers: Buffer[],
  type: ImageType,
): Promise<Buffer[]> => {
  return Promise.all(buffers.map((buffer) => processImage(buffer, type)));
};

// ─────────────────────────────────────────
// GET IMAGE METADATA
// useful for validation
// ─────────────────────────────────────────
export const getImageMetadata = async (
  buffer: Buffer,
): Promise<sharp.Metadata> => {
  return sharp(buffer).metadata();
};
