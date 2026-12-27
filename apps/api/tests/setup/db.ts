import { PrismaMssql } from '@prisma/adapter-mssql';
import { PrismaClient } from '../../src/generated/prisma/client';
import { toTestDatabaseUrl } from './testDatabaseUrl';

/** The tests' own connection. It also works in tests that mock the app's `lib/prisma`. */
export const db = new PrismaClient({
  adapter: new PrismaMssql(toTestDatabaseUrl(process.env.DATABASE_URL)),
});
