import type { Role } from '@event-portal/shared';
import type { RequestHandler } from 'express';
import { currentUser } from '../auth/currentUser';
import { AppError } from '../errors/AppError';

/** Checks only the role. Whether the user owns the event or registration is the service's job. */
export function requireRole(role: Role): RequestHandler {
  return (req, _res, next) => {
    if (currentUser(req).role !== role) throw new AppError('FORBIDDEN');
    next();
  };
}
