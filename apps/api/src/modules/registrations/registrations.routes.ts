import { Router } from 'express';

/** /registrations */
export const registrationsRouter = Router();

/** /events/:id/registrations. mergeParams makes the event's :id available here. */
export const eventRegistrationsRouter = Router({ mergeParams: true });

/** /me */
export const meRouter = Router();
