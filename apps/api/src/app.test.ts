import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from './app';
import { prisma } from './lib/prisma';

vi.mock('./lib/prisma', () => ({ prisma: { $queryRaw: vi.fn() } }));

const queryRaw = vi.mocked(prisma.$queryRaw);
const app = createApp();

describe('GET /health', () => {
  it('answers 200 when the database is up', async () => {
    queryRaw.mockResolvedValueOnce([]);
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', db: 'up' });
  });

  it('answers 503 without details when the database is down', async () => {
    queryRaw.mockRejectedValueOnce(new Error('secret detail'));
    const res = await request(app).get('/health');
    expect(res.status).toBe(503);
    expect(res.body).toEqual({ status: 'error', db: 'down' });
  });
});

describe('createApp', () => {
  it.each(['/unknown', '/api/v1/unknown'])('answers %s with 404 NOT_FOUND', async (path) => {
    const res = await request(app).get(path);
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('returns a safe request ID from the client', async () => {
    const res = await request(app).get('/unknown').set('X-Request-Id', 'abc-123');
    expect(res.headers['x-request-id']).toBe('abc-123');
    expect(res.body.error.requestId).toBe('abc-123');
  });

  it('replaces an unsafe request ID', async () => {
    const res = await request(app).get('/unknown').set('X-Request-Id', '<script>');
    expect(res.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('allows only the configured origin', async () => {
    const allowed = await request(app).get('/unknown').set('Origin', 'http://localhost:5173');
    const other = await request(app).get('/unknown').set('Origin', 'https://other.example');
    expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    expect(other.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('sends security headers and hides Express', async () => {
    const res = await request(app).get('/unknown');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });
});
