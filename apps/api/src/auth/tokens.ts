import type { Role } from '@event-portal/shared';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../config/env';

const ALGORITHM = 'HS256';

export interface AccessTokenClaims {
  sub: string;
  role: Role;
}

export function signAccessToken(user: { id: string; role: Role }): {
  token: string;
  expiresAt: string;
} {
  const token = jwt.sign({ role: user.role }, env.JWT_SECRET, {
    algorithm: ALGORITHM,
    subject: user.id,
    expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'],
  });
  const { exp } = jwt.decode(token) as { exp: number };
  return { token, expiresAt: new Date(exp * 1000).toISOString() };
}

/** Returns null for an expired, tampered or wrongly signed token. */
export function verifyAccessToken(token: string): AccessTokenClaims | null {
  try {
    const payload = jwt.verify(token, env.JWT_SECRET, { algorithms: [ALGORITHM] });
    return typeof payload === 'object' && payload.sub
      ? { sub: payload.sub, role: payload.role as Role }
      : null;
  } catch {
    return null;
  }
}
