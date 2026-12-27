import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Prisma } from '../generated/prisma/client';
import { prisma } from './prisma';
import { onCommit, withTransaction } from './transaction';

vi.mock('./prisma', () => ({ prisma: { $transaction: vi.fn() } }));

const transaction = vi.mocked(prisma.$transaction);
const wakeWorker = vi.fn();
const work = async () => 'result';

const prismaError = (code: string, meta?: Record<string, unknown>) =>
  new Prisma.PrismaClientKnownRequestError('failed', { code, clientVersion: 'test', meta });
const modelDeadlock = prismaError('P2034');
const rawSqlDeadlock = prismaError('P2010', {
  driverAdapterError: { cause: { kind: 'TransactionWriteConflict' } },
});

beforeEach(() => {
  transaction.mockReset();
  wakeWorker.mockReset();
  onCommit(wakeWorker);
});

describe('withTransaction', () => {
  it('returns the result and wakes the worker once', async () => {
    transaction.mockResolvedValueOnce('result');
    await expect(withTransaction(work)).resolves.toBe('result');
    expect(transaction).toHaveBeenCalledTimes(1);
    expect(wakeWorker).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['a model query', modelDeadlock],
    ['raw SQL', rawSqlDeadlock],
  ])('runs once more after a deadlock in %s', async (_source, deadlock) => {
    transaction.mockRejectedValueOnce(deadlock).mockResolvedValueOnce('result');
    await expect(withTransaction(work)).resolves.toBe('result');
    expect(transaction).toHaveBeenCalledTimes(2);
    expect(wakeWorker).toHaveBeenCalledTimes(1);
  });

  it('gives up after the second deadlock', async () => {
    transaction.mockRejectedValue(modelDeadlock);
    await expect(withTransaction(work)).rejects.toBe(modelDeadlock);
    expect(transaction).toHaveBeenCalledTimes(2);
    expect(wakeWorker).not.toHaveBeenCalled();
  });

  it.each([new Error('other'), prismaError('P2002'), prismaError('P2010')])(
    'never retries another error',
    async (error) => {
      transaction.mockRejectedValue(error);
      await expect(withTransaction(work)).rejects.toBe(error);
      expect(transaction).toHaveBeenCalledTimes(1);
      expect(wakeWorker).not.toHaveBeenCalled();
    },
  );
});
