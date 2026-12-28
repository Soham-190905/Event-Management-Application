import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { isCancel } from 'axios';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ApiError, httpClient } from './httpClient';

const validationError = {
  code: 'VALIDATION_ERROR',
  message: 'Some fields are not valid',
  details: [{ field: 'email', message: 'Enter a valid email address' }],
};
const answers: Record<string, { status: number; body: string }> = {
  '/ok': { status: 200, body: JSON.stringify({ data: 'ok' }) },
  '/invalid': { status: 400, body: JSON.stringify({ error: validationError }) },
  '/unknown-code': { status: 418, body: JSON.stringify({ error: { code: 'TEAPOT' } }) },
  '/html': { status: 502, body: '<h1>Bad gateway</h1>' },
};

const server = createServer((req, res) => {
  const { status, body } = answers[req.url ?? ''] ?? { status: 404, body: '' };
  res.writeHead(status).end(body);
});
let baseURL = '';

beforeAll(async () => {
  await new Promise<void>((resolve) => server.listen(0, 'localhost', resolve));
  baseURL = `http://localhost:${(server.address() as AddressInfo).port}`;
});
afterAll(() => server.close());

const errorFrom = (path: string, options = {}): Promise<unknown> =>
  httpClient.get(path, { baseURL, ...options }).catch((error: unknown) => error);

describe('httpClient', () => {
  it('returns a successful response', async () => {
    expect((await httpClient.get('/ok', { baseURL })).data).toEqual({ data: 'ok' });
  });

  it('turns an API error into an ApiError with its code and details', async () => {
    const error = await errorFrom('/invalid');
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 400, ...validationError });
  });

  it.each([
    ['/html', 502],
    ['/unknown-code', 418],
  ])('shows a general message if %s is not an answer from our API', async (path, status) => {
    expect(await errorFrom(path)).toMatchObject({
      status,
      code: 'INTERNAL_ERROR',
      message: 'Something went wrong. Please try again',
    });
  });

  it('has the status 0 if the server cannot be reached', async () => {
    const error = await errorFrom('/ok', { baseURL: 'http://localhost:1' });
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 0,
      code: 'INTERNAL_ERROR',
      message: "Can't reach the server. Check your connection and try again",
    });
  });

  it('does not report a cancelled request as a failure', async () => {
    const error = await errorFrom('/ok', { signal: AbortSignal.abort() });
    expect(isCancel(error)).toBe(true);
  });
});
