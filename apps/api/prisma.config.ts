import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  // Not Prisma's env() helper: it fails without a value, and `prisma generate` in CI needs no database.
  datasource: { url: process.env.DATABASE_URL },
});
