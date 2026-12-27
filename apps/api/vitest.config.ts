import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    // Tests never load .env, so they can't reach a real database by accident.
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: 'sqlserver://localhost:1433;database=event_portal_test',
      CORS_ORIGIN: 'http://localhost:5173',
      APP_BASE_URL: 'http://localhost:5173',
      JWT_SECRET: 'test-only-test-only-test-only-test-only',
      EMAIL_ENABLED: 'false',
      LOG_LEVEL: 'silent',
    },
  },
});
