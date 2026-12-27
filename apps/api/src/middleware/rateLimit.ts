import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import { AppError } from '../errors/AppError';

const ONE_MINUTE_MS = 60_000;
const MAX_ATTEMPTS = 10;

/** App Service can send "1.2.3.4:50123". With the port, every connection would get its own limit. */
export function withoutPort(address: string): string {
  const [, ipv4, ipv6] = /^(?:([\d.]+)|\[(.+)\]):\d+$/.exec(address) ?? [];
  return ipv4 ?? ipv6 ?? address;
}

/** Signup and login share this limiter, so they also share the 10 attempts (SPEC §9). */
export const authRateLimit = rateLimit({
  windowMs: ONE_MINUTE_MS,
  limit: MAX_ATTEMPTS,
  legacyHeaders: false,
  keyGenerator: (req) => ipKeyGenerator(withoutPort(req.ip ?? '')),
  handler: (_req, _res, next) => next(new AppError('RATE_LIMITED')),
});
