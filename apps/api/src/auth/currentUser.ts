import type { Role } from '@event-portal/shared';
import type { Request } from 'express';

/** The logged-in user, as `authenticate` loads it from the database. */
export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  timeZone: string;
}

/** For controllers behind `authenticate`: `currentUser(req)` is never undefined. */
export function currentUser(req: Request): AuthUser {
  if (!req.user) throw new Error('currentUser() needs the authenticate middleware on this route');
  return req.user;
}
