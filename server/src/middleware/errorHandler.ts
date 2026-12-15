import { Request, Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';

interface ApiError extends Error {
  statusCode?: number;
  status?: number;
  code?: string;
  type?: string;
}

/**
 * Global error handler — maps Prisma, Zod, and body-parser errors to accurate
 * 4xx HTTP status codes and never leaks stack traces or raw internals in production.
 */
export const errorHandler = (
  err: ApiError,
  _req: Request,
  res: Response,
  _next: NextFunction
): void => {
  if (err instanceof ZodError) {
    res.status(400).json({
      success: false,
      error: 'Validation failed',
      details: err.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      })),
    });
    return;
  }

  let statusCode = err.statusCode || err.status || 500;
  let publicMessage: string | null = null;

  if (err.type === 'entity.parse.failed') {
    statusCode = 400;
    publicMessage = 'Invalid JSON request body.';
  } else if (err.type === 'entity.too.large') {
    statusCode = 413;
    publicMessage = 'Request payload is too large.';
  } else if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2023') {
      statusCode = 400;
      publicMessage = 'Invalid identifier or parameter format.';
    } else if (err.code === 'P2025') {
      statusCode = 404;
      publicMessage = 'Requested resource was not found.';
    } else if (err.code === 'P2002') {
      statusCode = 409;
      publicMessage = 'A record with the same unique value already exists.';
    } else if (err.code === 'P2003') {
      statusCode = 400;
      publicMessage = 'Referenced record does not exist.';
    }
  } else if (err instanceof Prisma.PrismaClientValidationError) {
    statusCode = 400;
    publicMessage = 'Invalid request data.';
  }

  const isProduction = process.env.NODE_ENV === 'production';
  const message =
    publicMessage ||
    (statusCode === 500 && isProduction
      ? 'An unexpected error occurred. Please try again later.'
      : err.message || 'Internal Server Error');

  console.error(`[ERROR] ${statusCode} - ${err.message}`, {
    stack: process.env.NODE_ENV === 'development' ? err.stack : undefined,
    code: err.code,
  });

  res.status(statusCode).json({
    success: false,
    error: message,
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
};

/**
 * 404 handler for unmatched routes.
 */
export const notFoundHandler = (
  req: Request,
  res: Response,
  _next: NextFunction
): void => {
  res.status(404).json({
    success: false,
    error: `Route ${req.method} ${req.originalUrl} not found`,
  });
};

/**
 * Helper to create typed API errors.
 */
export class AppError extends Error {
  statusCode: number;
  code?: string;

  constructor(message: string, statusCode: number = 500, code?: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    Object.setPrototypeOf(this, AppError.prototype);
  }
}
