import { DEFAULT_MESSAGES, type ApiErrorBody } from '@event-portal/shared';
import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import { Prisma } from '../generated/prisma/client';
import { isDeadlock, isUniqueViolation } from '../lib/transaction';
import { AppError } from './AppError';

/** Errors from express.json() carry a type such as "entity.parse.failed". */
function isBodyParserError(err: unknown): boolean {
  return (
    err instanceof Error &&
    'type' in err &&
    typeof err.type === 'string' &&
    err.type.startsWith('entity.')
  );
}

function toAppError(err: unknown): AppError {
  if (err instanceof AppError) return err;
  if (err instanceof ZodError) {
    return new AppError('VALIDATION_ERROR', {
      details: err.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      })),
    });
  }
  if (isBodyParserError(err)) {
    return new AppError('VALIDATION_ERROR', { message: 'Malformed JSON body' });
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2025') return new AppError('NOT_FOUND', { cause: err });
    if (isUniqueViolation(err) || isDeadlock(err)) return new AppError('CONFLICT', { cause: err });
  }
  return new AppError('INTERNAL_ERROR', { cause: err });
}

/** The only place that builds error responses. */
export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  const appError = toAppError(err);
  const isServerError = appError.status >= 500;

  req.log[isServerError ? 'error' : 'warn']({ err, code: appError.code }, appError.message);

  const body: ApiErrorBody = {
    error: {
      code: appError.code,
      message: isServerError ? DEFAULT_MESSAGES.INTERNAL_ERROR : appError.message,
      details: appError.details,
      requestId: String(req.id),
    },
  };
  res.status(appError.status).json(body);
};
