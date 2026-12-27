import { describe, expect, it } from 'vitest';
import { verifyPassword } from '../../src/auth/passwords';
import { verifyAccessToken } from '../../src/auth/tokens';
import { db } from '../setup/db';
import { as } from './auth';
import {
  createEvent,
  createOrganizer,
  createParticipant,
  createRegistration,
  TEST_PASSWORD,
} from './factories';
import { expectCountersConsistent } from './invariants';

describe('test helpers', () => {
  it('create a user who can log in', async () => {
    const participant = await createParticipant();
    expect(await verifyPassword(TEST_PASSWORD, participant.passwordHash)).toBe(true);
    const token = as(participant).Authorization.replace('Bearer ', '');
    expect(verifyAccessToken(token)).toEqual({ sub: participant.id, role: 'PARTICIPANT' });
  });

  it('start every test with empty tables', async () => {
    expect(await db.user.count()).toBe(0);
  });

  it('create an event at the requested time', async () => {
    const organizer = await createOrganizer();
    const event = await createEvent({ organizerId: organizer.id, startsIn: '-1h', durationH: 3 });
    expect(event.organizerId).toBe(organizer.id);
    expect((event.startAt.getTime() - Date.now()) / 3_600_000).toBeCloseTo(-1, 1);
    expect(event.endAt.getTime() - event.startAt.getTime()).toBe(3 * 3_600_000);
  });

  it('keep the seat counters correct for every status', async () => {
    const { id: eventId } = await createEvent();
    for (const status of ['PENDING', 'APPROVED', 'APPROVED', 'REJECTED', 'CANCELLED'] as const) {
      await createRegistration({ eventId, status });
    }
    const event = await db.event.findUniqueOrThrow({ where: { id: eventId } });
    expect(event).toMatchObject({ pendingCount: 1, approvedCount: 2 });
    await expectCountersConsistent();
  });

  it('notice a wrong seat counter', async () => {
    await createEvent({ approvedCount: 1 });
    await expect(expectCountersConsistent()).rejects.toThrow();
  });
});
