// src/middlewares/role.middleware.ts

import type { Request, Response, NextFunction } from "express";
import { ForbiddenError, UnauthorizedError } from "../utils/apiError.js";

// ─────────────────────────────────────────
// AUTHORIZE ADMIN
// must be used AFTER authenticate middleware
// ─────────────────────────────────────────
export const authorizeAdmin = (
  req: Request,
  _res: Response,
  next: NextFunction,
): void => {
  // authenticate middleware runs first
  // so req.user is already set
  if (!req.user) {
    throw new UnauthorizedError("Please login to access this resource");
  }

  if (req.user.role !== "ADMIN") {
    throw new ForbiddenError("Access denied — admin privileges required");
  }

  next();
};

// ─────────────────────────────────────────
// AUTHORIZE CUSTOMER
// blocks admin from customer only routes
// example: placing orders, managing own cart
// ─────────────────────────────────────────
export const authorizeCustomer = (
  req: Request,
  _res: Response,
  next: NextFunction,
): void => {
  if (!req.user) {
    throw new UnauthorizedError("Please login to access this resource");
  }

  if (req.user.role !== "CUSTOMER") {
    throw new ForbiddenError(
      "Access denied — this route is for customers only",
    );
  }

  next();
};

// ─────────────────────────────────────────
// AUTHORIZE ROLES — flexible
// use when multiple roles can access a route
// example: authorizeRoles("ADMIN", "CUSTOMER")
// ─────────────────────────────────────────
export const authorizeRoles = (...roles: string[]) => {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      throw new UnauthorizedError("Please login to access this resource");
    }

    if (!roles.includes(req.user.role)) {
      throw new ForbiddenError(
        `Access denied — required role: ${roles.join(" or ")}`,
      );
    }

    next();
  };
};
