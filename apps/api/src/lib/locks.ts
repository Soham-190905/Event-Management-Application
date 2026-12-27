import type { RegistrationStatus } from '@event-portal/shared';
import type { Prisma } from '../generated/prisma/client';

/** Must be the first statement of the transaction (database design §3.6). */
export async function lockUser(tx: Prisma.TransactionClient, userId: string): Promise<void> {
  await tx.$queryRaw`SELECT id FROM users WITH (UPDLOCK, ROWLOCK) WHERE id = ${userId}`;
}

/** Returns the latest status. Never decide on a status that was read before this lock. */
export async function lockRegistration(
  tx: Prisma.TransactionClient,
  registrationId: string,
): Promise<RegistrationStatus | undefined> {
  const rows = await tx.$queryRaw<{ status: RegistrationStatus }[]>`
    SELECT status FROM registrations WITH (UPDLOCK, ROWLOCK) WHERE id = ${registrationId}`;
  return rows[0]?.status;
}
