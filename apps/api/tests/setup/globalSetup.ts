import { execSync } from 'node:child_process';
import { toTestDatabaseUrl } from './testDatabaseUrl';

/** Runs once before all tests: empties the test database and applies every migration. */
export default function setup(): void {
  const testUrl = toTestDatabaseUrl(process.env.DATABASE_URL);
  execSync('npx prisma migrate reset --force', {
    env: { ...process.env, DATABASE_URL: testUrl },
    stdio: ['ignore', 'ignore', 'inherit'],
  });
}
