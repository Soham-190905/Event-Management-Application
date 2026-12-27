import 'dotenv/config';
import { PrismaMssql } from '@prisma/adapter-mssql';
import { PrismaClient } from '../src/generated/prisma/client';
import { findCounterDrift } from './counterDrift';

async function main(): Promise<void> {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set');

  const prisma = new PrismaClient({ adapter: new PrismaMssql(url) });
  try {
    const drift = await findCounterDrift(prisma);
    if (drift.length === 0) {
      process.stdout.write('Seat counters match the registrations.\n');
      return;
    }
    process.stderr.write(`Wrong seat counters:\n${JSON.stringify(drift, null, 2)}\n`);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

await main();
