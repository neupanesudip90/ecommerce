// src/middlewares/auth.middleware.ts

import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { prisma } from "../config/db.js";
import { UnauthorizedError } from "../utils/apiError.js";

// ─────────────────────────────────────────
// EXTEND EXPRESS REQUEST TYPE
// adds user to req object
// ─────────────────────────────────────────
declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        email: string;
        role: string;
      };
    }
  }
}

// ─────────────────────────────────────────
// JWT PAYLOAD TYPE
// ─────────────────────────────────────────
interface JwtPayload {
  userId: string;
  email: string;
  role: string;
}

// ─────────────────────────────────────────
// AUTHENTICATE MIDDLEWARE
// verifies JWT token and attaches user to req
// ─────────────────────────────────────────
export const authenticate = async (
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    // ─────────────────────────────────────────
    // STEP 1 — get token from header
    // Authorization: Bearer <token>
    // ─────────────────────────────────────────
    const authHeader = req.headers.authorization;

    if (!authHeader?.startsWith("Bearer ")) {
      throw new UnauthorizedError("No token provided — please login");
    }

    const token = authHeader.split(" ")[1];

    if (!token) {
      throw new UnauthorizedError("No token provided — please login");
    }

    // ─────────────────────────────────────────
    // STEP 2 — verify token
    // throws JsonWebTokenError or TokenExpiredError
    // if invalid — caught by globalErrorHandler
    // ─────────────────────────────────────────
    const secret = process.env.JWT_SECRET;

    if (!secret) {
      throw new Error("JWT_SECRET is not defined in environment variables");
    }

    const decoded = jwt.verify(token, secret) as JwtPayload;

    // ─────────────────────────────────────────
    // STEP 3 — check user still exists in DB
    // token valid but user may have been deleted
    // ─────────────────────────────────────────
    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: {
        id: true,
        email: true,
        role: true,
        isActive: true,
      },
    });

    if (!user) {
      throw new UnauthorizedError("User no longer exists — please login again");
    }

    // ─────────────────────────────────────────
    // STEP 4 — check user is not banned/deactivated
    // ─────────────────────────────────────────
    if (!user.isActive) {
      throw new UnauthorizedError(
        "Your account has been deactivated — please contact support",
      );
    }

    // ─────────────────────────────────────────
    // STEP 5 — attach user to request
    // available as req.user in all controllers
    // ─────────────────────────────────────────
    req.user = {
      id: user.id,
      email: user.email,
      role: user.role,
    };

    next();
  } catch (error) {
    next(error);
  }
};
