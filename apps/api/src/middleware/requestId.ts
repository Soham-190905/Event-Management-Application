import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';

const HEADER = 'X-Request-Id';
// A client may send its own ID, but only a harmless one: it ends up in our logs.
const SAFE_ID = /^[\w-]{1,64}$/;

export function requestId(): RequestHandler {
  return (req, res, next) => {
    const received = req.get(HEADER);
    req.id = received && SAFE_ID.test(received) ? received : randomUUID();
    res.set(HEADER, req.id);
    next();
  };
}
