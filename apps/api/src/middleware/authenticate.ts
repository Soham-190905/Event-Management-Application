import type { RequestHandler } from 'express';
import { verifyAccessToken } from '../auth/tokens';
import { AppError } from '../errors/AppError';
import { prisma } from '../lib/prisma';
import * as usersRepo from '../modules/users/users.repository';

const BEARER = 'Bearer ';

export const authenticate: RequestHandler = async (req, _res, next) => {
  const header = req.get('Authorization');
  const claims = header?.startsWith(BEARER) ? verifyAccessToken(header.slice(BEARER.length)) : null;
  if (!claims) throw new AppError('UNAUTHENTICATED');

  // The role comes from the database, not from the token. Deleted users are refused.
  const user = await usersRepo.findAuthUserById(prisma, claims.sub);
  if (!user) throw new AppError('UNAUTHENTICATED');

  req.user = user;
  next();
};
