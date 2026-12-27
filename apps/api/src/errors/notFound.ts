import type { RequestHandler } from 'express';
import { AppError } from './AppError';

export const notFound: RequestHandler = () => {
  throw new AppError('NOT_FOUND');
};
