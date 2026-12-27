import { pinoHttp } from 'pino-http';
import { logger } from '../lib/logger';

/** One line per request. The ID comes from the requestId middleware, which must run first. */
export const httpLogger = pinoHttp({ logger, genReqId: (req) => req.id });
