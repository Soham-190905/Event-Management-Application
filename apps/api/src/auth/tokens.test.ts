import jwt from 'jsonwebtoken';
import { describe, expect, it } from 'vitest';
import { env } from '../config/env';
import { signAccessToken, verifyAccessToken } from './tokens';

const user = { id: 'user-1', role: 'ORGANIZER' } as const;
const claims = { role: user.role };

describe('access tokens', () => {
  it('can be signed and verified, and expire after 8 hours', () => {
    const { token, expiresAt } = signAccessToken(user);
    expect(verifyAccessToken(token)).toEqual({ sub: 'user-1', role: 'ORGANIZER' });
    const hoursLeft = (Date.parse(expiresAt) - Date.now()) / 3_600_000;
    expect(hoursLeft).toBeCloseTo(8, 1);
  });

  it.each([
    ['garbage', 'not-a-token'],
    ['another secret', jwt.sign(claims, 'x'.repeat(32), { subject: user.id })],
    ['an expired token', jwt.sign(claims, env.JWT_SECRET, { subject: user.id, expiresIn: -1 })],
    [
      'another algorithm',
      jwt.sign(claims, env.JWT_SECRET, { subject: user.id, algorithm: 'HS512' }),
    ],
    ['no signature', jwt.sign(claims, '', { subject: user.id, algorithm: 'none' })],
    ['no user', jwt.sign(claims, env.JWT_SECRET)],
  ])('are rejected with %s', (_reason, token) => {
    expect(verifyAccessToken(token)).toBeNull();
  });
});
