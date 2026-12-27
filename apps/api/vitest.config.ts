import 'dotenv/config'; // DATABASE_URL from .env; CI sets its own
import { defineConfig } from 'vitest/config';
import { toTestDatabaseUrl } from './tests/setup/testDatabaseUrl';

export default defineConfig({
  test: {
    environment: 'node',
    globalSetup: './tests/setup/globalSetup.ts',
    setupFiles: './tests/setup/perTest.ts',
    fileParallelism: false, // all files share one database
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: toTestDatabaseUrl(process.env.DATABASE_URL),
      CORS_ORIGIN: 'http://localhost:5173',
      APP_BASE_URL: 'http://localhost:5173',
      JWT_SECRET: 'test-only-test-only-test-only-test-only',
      JWT_EXPIRES_IN: '8h',
      EMAIL_ENABLED: 'false',
      LOG_LEVEL: 'silent',
    },
  },
});
