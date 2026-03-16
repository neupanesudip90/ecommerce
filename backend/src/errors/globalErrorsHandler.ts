// global error handling middleware
// catches any error thrown in controllers and sends a proper response

import type { Request, Response, NextFunction } from "express";
import { ApiError} from "../utils/apiError.js";
import { ZodError } from "zod";
import jwt from "jsonwebtoken";

const { JsonWebTokenError, TokenExpiredError } = jwt;

export const globalErrorHandler = (
  err: Error,
  req: Request,
  res: Response,
  _next: NextFunction,  //_next --> yes I know, I left it intentionally
): void => {
    //it print error message path and method of error for developer .
    //then send to if condition to check what type of error and send it to the client 
    console.error("ERROR:", {
      message: (err as Error)?.message,
      path: req.path,
      method: req.method,
    });

    // asking → "is this error an ApiError?"
// returns → true or false
    if (err instanceof ApiError) {
        res.status(err.statusCode).json({
            success: false,
            message: err.message,
            data: null,
        });
        return;
    }
    if (err instanceof ZodError) {
        res.status(400).json({
            success: false,
            message: "Validation failed.",
            data: null,
        });
        return;
    } 
    if (err instanceof TokenExpiredError) {
        res.status(401).json({
            success: false,
            message: "Token expired.",
            data: null,
        });
        return;
    }
    if (err instanceof JsonWebTokenError) {
        res.status(401).json({
            success: false,
            message: "Invalid token.",
            data: null,
        });
        return;
    }
        res.status(500).json({
            success: false,
            message: "An unexpected error occurred.",
            data: null,
        });
    }

