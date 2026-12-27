import type { PrismaClient } from '../src/generated/prisma/client';

interface CounterDrift {
  id: string;
  approved_count: number;
  pending_count: number;
  actual_approved: number;
  actual_pending: number;
}

/** Events whose stored seat counters don't match their registrations (INV-5). */
export function findCounterDrift(prisma: PrismaClient): Promise<CounterDrift[]> {
  return prisma.$queryRaw<CounterDrift[]>`
    SELECT e.id, e.approved_count, e.pending_count,
           COUNT(CASE WHEN r.status = 'APPROVED' THEN 1 END) AS actual_approved,
           COUNT(CASE WHEN r.status = 'PENDING'  THEN 1 END) AS actual_pending
      FROM events e LEFT JOIN registrations r ON r.event_id = e.id
     GROUP BY e.id, e.approved_count, e.pending_count
    HAVING e.approved_count <> COUNT(CASE WHEN r.status = 'APPROVED' THEN 1 END)
        OR e.pending_count  <> COUNT(CASE WHEN r.status = 'PENDING'  THEN 1 END)`;
}
