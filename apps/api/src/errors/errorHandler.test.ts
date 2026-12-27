import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { Prisma } from '../generated/prisma/client';
import { httpLogger } from '../middleware/httpLogger';
import { requestId } from '../middleware/requestId';
import { AppError } from './AppError';
import { errorHandler } from './errorHandler';

function appThatThrows(error: unknown) {
  const app = express();
  app.use(requestId(), httpLogger, express.json());
  app.post('/', () => {
    throw error;
  });
  app.use(errorHandler);
  return app;
}
const responseTo = (error: unknown) => request(appThatThrows(error)).post('/');
const prismaError = (code: string) =>
  new Prisma.PrismaClientKnownRequestError('secret detail', { code, clientVersion: 'test' });

describe('errorHandler', () => {
  it('sends an AppError with its details and the request ID', async () => {
    const conflicts = [{ eventId: 'e1', name: 'Meetup', startAt: 'a', endAt: 'b' }];
    const res = await responseTo(new AppError('EVENT_TIME_CONFLICT', { details: { conflicts } }));
    expect(res.status).toBe(409);
    expect(res.body).toEqual({
      error: {
        code: 'EVENT_TIME_CONFLICT',
        message: 'This event overlaps with another registration',
        details: { conflicts },
        requestId: res.headers['x-request-id'],
      },
    });
  });

  it('turns a Zod error into field errors', async () => {
    const schema = z.object({ user: z.object({ name: z.string('Enter a name') }) });
    const res = await responseTo(schema.safeParse({ user: {} }).error);
    expect(res.status).toBe(400);
    expect(res.body.error).toMatchObject({
      code: 'VALIDATION_ERROR',
      details: [{ field: 'user.name', message: 'Enter a name' }],
    });
  });

  it('answers malformed JSON with 400', async () => {
    const res = await responseTo(null).type('json').send('{"name":');
    expect(res.status).toBe(400);
    expect(res.body.error).toMatchObject({
      code: 'VALIDATION_ERROR',
      message: 'Malformed JSON body',
    });
  });

  it.each([
    ['P2025', 404, 'NOT_FOUND'],
    ['P2002', 409, 'CONFLICT'],
    ['P2034', 409, 'CONFLICT'],
    ['P2003', 500, 'INTERNAL_ERROR'],
  ])('turns Prisma %s into %i %s', async (prismaCode, status, code) => {
    const res = await responseTo(prismaError(prismaCode));
    expect(res.status).toBe(status);
    expect(res.body.error.code).toBe(code);
    expect(res.text).not.toContain('secret detail');
  });

  it('hides the details of an unexpected error', async () => {
    const res = await responseTo(new Error('secret detail'));
    expect(res.status).toBe(500);
    expect(res.body.error).toMatchObject({
      code: 'INTERNAL_ERROR',
      message: 'Something went wrong. Please try again',
    });
    expect(res.text).not.toContain('secret detail');
  });
});
