import { Router } from 'express';
import { eventRegistrationsRouter } from '../registrations/registrations.routes';

export const eventsRouter = Router();

eventsRouter.use('/:id/registrations', eventRegistrationsRouter);
