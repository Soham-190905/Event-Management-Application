import { Prisma } from '../generated/prisma/client';
import { prisma } from './prisma';

const TRANSACTION_OPTIONS = { timeout: 10_000, maxWait: 5_000 };

/** Model queries report a deadlock as P2034, raw SQL as P2010. The adapter marks both as TransactionWriteConflict. */
export function isDeadlock(err: unknown): boolean {
  if (!(err instanceof Prisma.PrismaClientKnownRequestError)) return false;
  const meta = err.meta as { driverAdapterError?: { cause?: { kind?: string } } } | undefined;
  return (
    err.code === 'P2034' || meta?.driverAdapterError?.cause?.kind === 'TransactionWriteConflict'
  );
}

export function isUniqueViolation(err: unknown): boolean {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002';
}

let afterCommit: () => void = () => {};

/** The server registers the outbox worker here. Tests start no worker, so nothing happens there. */
export function onCommit(callback: () => void): void {
  afterCommit = callback;
}

export async function withTransaction<T>(
  fn: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  const run = async () => {
    const result = await prisma.$transaction(fn, TRANSACTION_OPTIONS);
    afterCommit(); // only after a successful commit: emails go out at once
    return result;
  };

  try {
    return await run();
  } catch (err) {
    if (!isDeadlock(err)) throw err;
    return run(); // everything was rolled back, so running it again is safe
  }
}
