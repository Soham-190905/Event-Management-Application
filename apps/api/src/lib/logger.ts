import { pino, type LoggerOptions } from 'pino';
import { env } from '../config/env';

export const loggerOptions: LoggerOptions = {
  level: env.LOG_LEVEL,
  redact: [
    'req.headers.authorization',
    'req.headers["x-job-token"]',
    'password',
    '*.password',
    'err.body', // a JSON syntax error carries the raw request body
  ],
};

export const logger = pino(loggerOptions);
