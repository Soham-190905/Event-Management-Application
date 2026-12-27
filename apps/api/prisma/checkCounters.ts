import 'dotenv/config';
import { PrismaMssql } from '@prisma/adapter-mssql';
import { PrismaClient } from '../src/generated/prisma/client';

interface CounterDrift {
  id: string;
  approved_count: number;
  pending_count: number;
  actual_approved: number;
  actual_pending: number;
}

/** Events whose stored seat counters don't match their registrations (INV-5). */
function findCounterDrift(prisma: PrismaClient): Promise<CounterDrift[]> {
  return prisma.$queryRaw<CounterDrift[]>`
    SELECT e.id, e.approved_count, e.pending_count,
           COUNT(CASE WHEN r.status = 'APPROVED' THEN 1 END) AS actual_approved,
           COUNT(CASE WHEN r.status = 'PENDING'  THEN 1 END) AS actual_pending
      FROM events e LEFT JOIN registrations r ON r.event_id = e.id
     GROUP BY e.id, e.approved_count, e.pending_count
    HAVING e.approved_count <> COUNT(CASE WHEN r.status = 'APPROVED' THEN 1 END)
        OR e.pending_count  <> COUNT(CASE WHEN r.status = 'PENDING'  THEN 1 END)`;
}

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
