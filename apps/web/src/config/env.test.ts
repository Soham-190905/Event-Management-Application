import { describe, expect, it } from 'vitest';
import { EnvSchema } from './env';

const VITE_API_BASE_URL = 'http://localhost:4000/api/v1';

describe('EnvSchema', () => {
  it('uses the real API unless the mock API is switched on', () => {
    expect(EnvSchema.parse({ VITE_API_BASE_URL }).VITE_USE_MSW).toBe(false);
    expect(EnvSchema.parse({ VITE_API_BASE_URL, VITE_USE_MSW: 'false' }).VITE_USE_MSW).toBe(false);
    expect(EnvSchema.parse({ VITE_API_BASE_URL, VITE_USE_MSW: 'true' }).VITE_USE_MSW).toBe(true);
  });

  it.each([undefined, '', '/api/v1'])('refuses the API address "%s"', (address) => {
    expect(EnvSchema.safeParse({ VITE_API_BASE_URL: address }).success).toBe(false);
  });
});
