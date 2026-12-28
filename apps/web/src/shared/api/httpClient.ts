import {
  DEFAULT_MESSAGES,
  type ApiErrorBody,
  type ConflictDetails,
  type ErrorCode,
  type FieldErrors,
} from '@event-portal/shared';
import axios, { isAxiosError, isCancel } from 'axios';
import { env } from '../../config/env';

const UNREACHABLE_MESSAGE = "Can't reach the server. Check your connection and try again";

interface ApiErrorOptions {
  /** The HTTP status, or 0 if no answer arrived. */
  status: number;
  code: ErrorCode;
  message: string;
  details?: FieldErrors | ConflictDetails;
  cause?: unknown;
}

/** The only error that components and hooks get from a failed request. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: ErrorCode;
  readonly details?: FieldErrors | ConflictDetails;

  constructor({ status, code, message, details, cause }: ApiErrorOptions) {
    super(message, { cause });
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function isApiErrorBody(body: unknown): body is ApiErrorBody {
  const code = (body as Partial<ApiErrorBody> | null | undefined)?.error?.code;
  return code !== undefined && Object.hasOwn(DEFAULT_MESSAGES, code);
}

function toApiError(cause: unknown): ApiError {
  const response = isAxiosError<unknown>(cause) ? cause.response : undefined;
  if (!response) {
    return new ApiError({ status: 0, code: 'INTERNAL_ERROR', message: UNREACHABLE_MESSAGE, cause });
  }

  const { status, data } = response;
  if (isApiErrorBody(data)) {
    const { code, message, details } = data.error;
    return new ApiError({ status, code, message, details, cause });
  }
  // Not from our API, for example an HTML page from the hosting service.
  const code = 'INTERNAL_ERROR';
  return new ApiError({ status, code, message: DEFAULT_MESSAGES[code], cause });
}

/** Paths are relative to /api/v1. Never pass an address that a user typed. */
export const httpClient = axios.create({ baseURL: env.VITE_API_BASE_URL });

httpClient.interceptors.response.use(undefined, (error: unknown) => {
  // TanStack Query cancels requests that nobody needs any more. That isn't a failure.
  throw isCancel(error) ? error : toApiError(error);
});
