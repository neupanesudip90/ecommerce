// src/middlewares/upload.middleware.ts

import multer from "multer";
import { BadRequestError } from "../utils/apiError.js";
import type { Request } from "express";

// ─────────────────────────────────────────
// ALLOWED IMAGE TYPES
// ─────────────────────────────────────────
const ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
];

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB raw upload limit
// Sharp will compress it down before Cloudinary

// ─────────────────────────────────────────
// FILE FILTER
// ─────────────────────────────────────────
const fileFilter = (
  _req: Request,
  file: Express.Multer.File,
  cb: multer.FileFilterCallback,
) => {
  if (ALLOWED_MIME_TYPES.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(
      new BadRequestError(
        "Invalid file type — only JPEG, PNG and WebP images are allowed",
      ),
    );
  }
};

// ─────────────────────────────────────────
// MEMORY STORAGE
// keep in buffer → Sharp processes → Cloudinary
// no temp files on disk
// ─────────────────────────────────────────
const storage = multer.memoryStorage();

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: MAX_FILE_SIZE,
    files: 10,
  },
});

// ─────────────────────────────────────────
// EXPORT UPLOAD HANDLERS
// ─────────────────────────────────────────
export const uploadSingle = upload.single("image");
export const uploadMultiple = upload.array("images", 10);
