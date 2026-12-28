import cors from 'cors';
import express, { type RequestHandler } from 'express';
import helmet from 'helmet';
import { env } from './config/env';
import { errorHandler } from './errors/errorHandler';
import { notFound } from './errors/notFound';
import { prisma } from './lib/prisma';
import { authenticate } from './middleware/authenticate';
import { httpLogger } from './middleware/httpLogger';
import { requestId } from './middleware/requestId';
import { authRouter } from './modules/auth/auth.routes';
import { dashboardRouter } from './modules/dashboard/dashboard.routes';
import { eventsRouter } from './modules/events/events.routes';
import { meRouter, registrationsRouter } from './modules/registrations/registrations.routes';

const healthController: RequestHandler = async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: 'ok', db: 'up' });
  } catch (err) {
    req.log.error({ err }, 'Health check: the database does not answer');
    res.status(503).json({ status: 'error', db: 'down' });
  }
};

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(requestId());
  app.use(httpLogger);
  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGIN,
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
      exposedHeaders: ['Content-Disposition', 'X-Request-Id'],
    }),
  );
  app.use(express.json({ limit: '100kb' }));

  app.get('/health', healthController);

  const api = express.Router();
  api.use('/auth', authRouter);
  api.use(authenticate); // every route below needs a valid Bearer token
  api.use('/events', eventsRouter);
  api.use('/registrations', registrationsRouter);
  api.use('/me', meRouter);
  api.use('/dashboard', dashboardRouter);
  app.use('/api/v1', api);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
