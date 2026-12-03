import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { ZodError } from 'zod';

export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, message: string, code = 'API_ERROR', details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const notFoundError = (resource = 'Resource') =>
  new ApiError(404, `${resource} not found`, 'NOT_FOUND');

export function asyncHandler(
  handler: (req: Request, res: Response, next: NextFunction) => Promise<unknown>
): RequestHandler {
  return (req, res, next) => {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}

/** Express error middleware — every response uses the same envelope. */
export function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (error instanceof ZodError) {
    res.status(422).json({
      success: false,
      error: {
        message: 'Please check the highlighted fields.',
        code: 'VALIDATION_ERROR',
        details: error.issues.map((issue) => ({
          field: issue.path.join('.'),
          message: issue.message
        }))
      }
    });
    return;
  }

  if (error instanceof ApiError) {
    res.status(error.status).json({
      success: false,
      error: { message: error.message, code: error.code, details: error.details }
    });
    return;
  }

  const maybePgError = error as { code?: string; constraint?: string; detail?: string };
  if (maybePgError && typeof maybePgError.code === 'string' && maybePgError.code.startsWith('23')) {
    res.status(422).json({
      success: false,
      error: {
        message: 'The transaction violates a database constraint.',
        code: 'CONSTRAINT_ERROR',
        details: maybePgError.detail
      }
    });
    return;
  }

  console.error('[api] Unhandled error:', error);
  res.status(500).json({
    success: false,
    error: {
      message: 'Something went wrong while processing the request. Please try again.',
      code: 'INTERNAL_ERROR'
    }
  });
}

export function notFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({
    success: false,
    error: { message: 'Endpoint not found', code: 'NOT_FOUND' }
  });
}

export function ok<T>(res: Response, data: T, meta?: unknown, status = 200): void {
  res.status(status).json(meta === undefined ? { success: true, data } : { success: true, data, meta });
}
