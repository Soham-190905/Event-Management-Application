import { afterAll, beforeEach } from 'vitest';
import { db } from './db';

beforeEach(async () => {
  // Children first: SQL Server doesn't allow TRUNCATE on a table that a foreign key points to.
  await db.emailOutbox.deleteMany();
  await db.registration.deleteMany();
  await db.event.deleteMany();
  await db.user.deleteMany();
});

afterAll(() => db.$disconnect());
