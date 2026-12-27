import { setTimeout as sleep } from 'node:timers/promises';
import { afterAll, describe, expect, it } from 'vitest';
import type { Prisma } from '../src/generated/prisma/client';
import { lockRegistration, lockUser } from '../src/lib/locks';
import { prisma } from '../src/lib/prisma';
import { withTransaction } from '../src/lib/transaction';
import { createParticipant, createRegistration } from './helpers/factories';

type Work = (tx: Prisma.TransactionClient) => Promise<void>;

const HOLD_MS = 300;

/** Starts `second` while `first` still holds its locks, and returns the order in which they finished. */
async function runOverlapping(first: Work, second: Work): Promise<string[]> {
  const finished: string[] = [];
  let firstHasLocked = () => {};
  const locked = new Promise<void>((resolve) => (firstHasLocked = resolve));

  const firstRun = withTransaction(async (tx) => {
    await first(tx);
    firstHasLocked();
    await sleep(HOLD_MS);
    finished.push('first');
  });
  await Promise.race([locked, firstRun]);
  const secondRun = withTransaction(async (tx) => {
    await second(tx);
    finished.push('second');
  });

  await Promise.all([firstRun, secondRun]);
  return finished;
}

afterAll(() => prisma.$disconnect());

describe('lockUser', () => {
  it('makes a second transaction for the same user wait', async () => {
    const { id } = await createParticipant();
    const order = await runOverlapping(
      (tx) => lockUser(tx, id),
      (tx) => lockUser(tx, id),
    );
    expect(order).toEqual(['first', 'second']);
  });

  it('does not block another user', async () => {
    const [one, other] = [await createParticipant(), await createParticipant()];
    const order = await runOverlapping(
      (tx) => lockUser(tx, one.id),
      (tx) => lockUser(tx, other.id),
    );
    expect(order).toEqual(['second', 'first']);
  });
});

describe('lockRegistration', () => {
  it('waits, then returns the status that the first transaction wrote', async () => {
    const { id } = await createRegistration({ status: 'PENDING' });
    let statusAfterWaiting: string | undefined;

    await runOverlapping(
      async (tx) => {
        await lockRegistration(tx, id);
        await tx.registration.update({
          where: { id },
          data: { status: 'APPROVED', decidedAt: new Date() },
        });
      },
      async (tx) => {
        statusAfterWaiting = await lockRegistration(tx, id);
      },
    );
    expect(statusAfterWaiting).toBe('APPROVED');
  });

  it('returns nothing for an unknown registration', async () => {
    const status = await withTransaction((tx) => lockRegistration(tx, 'unknown'));
    expect(status).toBeUndefined();
  });
});
