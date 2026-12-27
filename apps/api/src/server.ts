import 'dotenv/config'; // first, because config/env.ts reads the variables when it's imported
import { createApp } from './app';
import { env } from './config/env';
import { logger } from './lib/logger';
import { prisma } from './lib/prisma';

const server = createApp().listen(env.PORT, (error) => {
  if (error) throw error;
  logger.info(`API listening on port ${env.PORT}`);
});

function shutDown(signal: string): void {
  logger.info(`${signal} received, shutting down`);
  server.close(() => void prisma.$disconnect());
}

process.once('SIGTERM', shutDown);
process.once('SIGINT', shutDown);
