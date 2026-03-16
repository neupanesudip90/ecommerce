// src/lib/token.ts

import jwt from "jsonwebtoken";

// ─────────────────────────────────────────
// TOKEN TYPES
// ─────────────────────────────────────────
interface AccessTokenPayload {
  userId: string;
  email: string;
  role: string;
}

interface RefreshTokenPayload {
  userId: string;
}

// ─────────────────────────────────────────
// SIGN ACCESS TOKEN
// short lived — 15 minutes
// ─────────────────────────────────────────
export const signAccessToken = (payload: AccessTokenPayload): string => {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET is not defined");

  return jwt.sign(payload, secret, {
    expiresIn: "15m",
  });
};

// ─────────────────────────────────────────
// SIGN REFRESH TOKEN
// long lived — 7 days
// ─────────────────────────────────────────
export const signRefreshToken = (payload: RefreshTokenPayload): string => {
  const secret = process.env.JWT_REFRESH_SECRET;
  if (!secret) throw new Error("JWT_REFRESH_SECRET is not defined");

  return jwt.sign(payload, secret, {
    expiresIn: "7d",
  });
};

// ─────────────────────────────────────────
// VERIFY ACCESS TOKEN
// ─────────────────────────────────────────
export const verifyAccessToken = (token: string): AccessTokenPayload => {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET is not defined");

  return jwt.verify(token, secret) as AccessTokenPayload;
};

// ─────────────────────────────────────────
// VERIFY REFRESH TOKEN
// ─────────────────────────────────────────
export const verifyRefreshToken = (token: string): RefreshTokenPayload => {
  const secret = process.env.JWT_REFRESH_SECRET;
  if (!secret) throw new Error("JWT_REFRESH_SECRET is not defined");

  return jwt.verify(token, secret) as RefreshTokenPayload;
};
