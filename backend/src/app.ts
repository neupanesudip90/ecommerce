// src/app.ts

import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import rateLimit from "express-rate-limit";
import { globalErrorHandler } from "./errors/globalErrorsHandler.js";
import router from "./routes/index.js";
import cookieParser from "cookie-parser";

const app = express();
app.use(cookieParser());

// SECURITY MIDDLEWARES


// sets security HTTP headers
// protects against common attacks
// example: XSS, clickjacking, sniffing
app.use(helmet());

// cors — which frontend URLs can call this API
app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:3000",
    credentials: true, // allow cookies to be sent
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"],
  }),
);


// RATE LIMITING
// prevent abuse — too many requests from same IP

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes window
  max: 100, // max 100 requests per window per IP
  message: {
    success: false,
    message: "Too many requests — please try again after 15 minutes",
    data: null,
  },
  standardHeaders: true, // return rate limit info in headers
  legacyHeaders: false,
});

app.use(limiter);


// BODY PARSERS
// parse incoming request bodies



// parse JSON bodies
// example: { "name": "T-Shirts" }
app.use(express.json({ limit: "10mb" }));

// parse URL encoded bodies
// example: form submissions
app.use(express.urlencoded({ extended: true, limit: "10mb" }));


// REQUEST LOGGING
// logs every request in terminal
// only in development

if (process.env.NODE_ENV === "development") {
  app.use(morgan("dev"));
  // logs: GET /api/v1/categories 200 23ms
}


// HEALTH CHECK
// simple endpoint to check if server is running
// used by deployment platforms and monitoring

app.get("/health", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "Server is running",
    data: {
      environment: process.env.NODE_ENV,
      timestamp: new Date().toISOString(),
    },
  });
});


// API ROUTES
// all routes prefixed with /api/v1

app.use("/api/v1", router);


// 404 HANDLER
// catches any route that doesn't exist
// must be after all routes

app.use((_req, res) => {
  res.status(404).json({
    success: false,
    message: "Route not found",
    data: null,
  });
});


// GLOBAL ERROR HANDLER
// must be last — after all routes and middlewares
// catches all errors thrown anywhere in app

app.use(globalErrorHandler);

export default app;
