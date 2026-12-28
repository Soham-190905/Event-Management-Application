import { describe, expect, it } from 'vitest';
import { ApiError } from '../shared/api/httpClient';
import { shouldRetry } from './queryClient';

const errorWith = (status: number) =>
  new ApiError({ status, code: 'INTERNAL_ERROR', message: 'Test' });

describe('shouldRetry', () => {
  it.each([0, 500, 503])('repeats a request that failed with %i once', (status) => {
    expect(shouldRetry(0, errorWith(status))).toBe(true);
    expect(shouldRetry(1, errorWith(status))).toBe(false);
  });

  it.each([400, 401, 404, 429])('never repeats a request that failed with %i', (status) => {
    expect(shouldRetry(0, errorWith(status))).toBe(false);
  });
});
