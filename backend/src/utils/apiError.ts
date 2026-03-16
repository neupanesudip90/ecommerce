// src/utils/apiError.ts


// BASE ERROR CLASS
//here Error is an built in class in js and we extend it to create our custom error class which is ApiError and then we can create specific error classes like BadRequestError, UnauthorizedError etc by extending ApiError class

export class ApiError extends Error {
  statusCode: any;
  isOperational: boolean;

  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true; // expected errors you threw on purpose
    Error.captureStackTrace(this, this.constructor);
  }
}


// 400 — BAD REQUEST
// wrong input, failed business logic
// example: coupon expired, out of stock

export class BadRequestError extends ApiError {
  constructor(message: string = "Bad request") {
    super(400, message);
  }
}


// 401 — UNAUTHORIZED
// not logged in or token invalid
// example: no token, expired token

export class UnauthorizedError extends ApiError {
  constructor(message: string = "Unauthorized — please login") {
    super(401, message);
  }
}


// 403 — FORBIDDEN
// logged in but not allowed
// example: customer accessing admin route

export class ForbiddenError extends ApiError {
  constructor(message: string = "Access denied") {
    super(403, message);
  }
}


// 404 — NOT FOUND
// resource doesnt exist
// example: product id not in db

export class NotFoundError extends ApiError {
  constructor(message: string = "Resource not found") {
    super(404, message);
  }
}


// 409 — CONFLICT
// duplicate resource
// example: email already registered

export class ConflictError extends ApiError {
  constructor(message: string = "Resource already exists") {
    super(409, message);
  }
}


// 422 — UNPROCESSABLE ENTITY
// input is valid format but fails business rules
// example: password too weak, invalid date range

export class UnprocessableError extends ApiError {
  constructor(message: string = "Unprocessable request") {
    super(422, message);
  }
}


// 429 — TOO MANY REQUESTS
// rate limit hit

export class TooManyRequestsError extends ApiError {
  constructor(message: string = "Too many requests — please slow down") {
    super(429, message);
  }
}


// 503 — SERVICE UNAVAILABLE
// external service down
// example: payment gateway, email service

export class ServiceUnavailableError extends ApiError {
  constructor(message: string = "Service unavailable — try again later") {
    super(503, message);
  }
}
