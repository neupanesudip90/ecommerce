
import type { Response } from "express";


// RESPONSE SHAPE
// every API response looks exactly the same

interface ApiResponseShape<T> {
  success: boolean;
  message: string;
  data: T | null;
  meta?: PaginationMeta; // only for paginated responses
}

interface PaginationMeta {
  total: number; // total records in db
  page: number; // current page
  limit: number; // records per page
  totalPages: number; // total pages
  hasNextPage: boolean;
  hasPrevPage: boolean;
}


// SUCCESS RESPONSE

export const sendSuccess = <T>(
  res: Response,
  message: string,
  data: T,
  statusCode: number = 200,
): void => {
  const response: ApiResponseShape<T> = {
    success: true,
    message,
    data,
  };
  res.status(statusCode).json(response);
};


// CREATED RESPONSE — 201
// specifically for POST requests that create something

export const sendCreated = <T>(
  res: Response,
  message: string,
  data: T,
): void => {
  sendSuccess(res, message, data, 201);
};


// PAGINATED RESPONSE
// for list endpoints with pagination

export const sendPaginated = <T>(
  res: Response,
  message: string,
  data: T[],
  meta: PaginationMeta,
): void => {
  const response: ApiResponseShape<T[]> = {
    success: true,
    message,
    data,
    meta,
  };
  res.status(200).json(response);
};


// NO CONTENT — 204
// for DELETE requests that return nothing

export const sendNoContent = (res: Response): void => {
  res.status(204).send();
};
