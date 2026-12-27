import { PrismaMssql } from '@prisma/adapter-mssql';
import { env } from '../config/env';
import { PrismaClient, type Prisma } from '../generated/prisma/client';

export const prisma = new PrismaClient({ adapter: new PrismaMssql(env.DATABASE_URL) });

/** Repositories accept both, so they work inside and outside a transaction. */
export type Db = PrismaClient | Prisma.TransactionClient;
