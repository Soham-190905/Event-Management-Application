import { expect } from 'vitest';
import { findCounterDrift } from '../../prisma/counterDrift';
import { db } from '../setup/db';

/** INV-5. Call it at the end of every registration and approval test. */
export async function expectCountersConsistent(): Promise<void> {
  expect(await findCounterDrift(db)).toEqual([]);
}
