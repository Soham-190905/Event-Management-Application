import {
  DEFAULT_MESSAGES,
  ERROR_HTTP_STATUS,
  type ConflictDetails,
  type ErrorCode,
  type FieldErrors,
} from '@event-portal/shared';

interface AppErrorOptions {
  message?: string;
  details?: FieldErrors | ConflictDetails;
  cause?: unknown;
}

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  readonly details?: FieldErrors | ConflictDetails;

  constructor(code: ErrorCode, options: AppErrorOptions = {}) {
    super(options.message ?? DEFAULT_MESSAGES[code], { cause: options.cause });
    this.code = code;
    this.status = ERROR_HTTP_STATUS[code];
    this.details = options.details;
  }
}
