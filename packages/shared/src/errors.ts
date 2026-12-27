import type { ConflictDto } from './dto';

export const ERROR_HTTP_STATUS = {
  VALIDATION_ERROR: 400,
  UNAUTHENTICATED: 401,
  INVALID_CREDENTIALS: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  EMAIL_ALREADY_EXISTS: 409,
  DUPLICATE_REGISTRATION: 409,
  REGISTRATION_REJECTED: 409,
  EVENT_TIME_CONFLICT: 409,
  EVENT_FULL: 409,
  EVENT_NOT_OPEN: 409,
  EVENT_NOT_EDITABLE: 409,
  EVENT_NOT_CANCELLABLE: 409,
  EVENT_HAS_ACTIVE_REGISTRATIONS: 409,
  CAPACITY_BELOW_ACTIVE_REGISTRATIONS: 409,
  REGISTRATION_NOT_PENDING: 409,
  REGISTRATION_NOT_CANCELLABLE: 409,
  RATE_LIMITED: 429,
  INTERNAL_ERROR: 500,
} as const;

export type ErrorCode = keyof typeof ERROR_HTTP_STATUS;

export const DEFAULT_MESSAGES: Record<ErrorCode, string> = {
  VALIDATION_ERROR: 'Some fields are not valid',
  UNAUTHENTICATED: 'Please log in to continue',
  INVALID_CREDENTIALS: 'Invalid email or password',
  FORBIDDEN: 'You do not have permission to do this',
  NOT_FOUND: 'Not found',
  CONFLICT: 'This conflicts with another change. Please try again',
  EMAIL_ALREADY_EXISTS: 'An account with this email already exists',
  DUPLICATE_REGISTRATION: 'You are already registered for this event',
  REGISTRATION_REJECTED:
    'Your registration for this event was rejected, so you cannot register again',
  EVENT_TIME_CONFLICT: 'This event overlaps with another registration',
  EVENT_FULL: 'This event is full',
  EVENT_NOT_OPEN: 'This is only possible before the event starts',
  EVENT_NOT_EDITABLE: 'Cancelled or completed events cannot be edited',
  EVENT_NOT_CANCELLABLE: 'Cancelled or completed events cannot be cancelled',
  EVENT_HAS_ACTIVE_REGISTRATIONS: 'This event has active registrations and cannot be deleted',
  CAPACITY_BELOW_ACTIVE_REGISTRATIONS:
    'Capacity cannot be lower than the number of seats already taken',
  REGISTRATION_NOT_PENDING: 'This registration is no longer pending',
  REGISTRATION_NOT_CANCELLABLE: 'This registration cannot be cancelled',
  RATE_LIMITED: 'Too many attempts. Please try again in a minute',
  INTERNAL_ERROR: 'Something went wrong. Please try again',
};

export type FieldErrors = { field: string; message: string }[];
export type ConflictDetails = { conflicts: ConflictDto[] };

export interface ApiErrorBody {
  error: {
    code: ErrorCode;
    message: string;
    details?: FieldErrors | ConflictDetails;
    requestId?: string;
  };
}
