import { randomUUID } from 'node:crypto';
import type { RegistrationStatus, Role } from '@event-portal/shared';
import { hashPassword } from '../../src/auth/passwords';
import type { Event, Prisma, Registration, User } from '../../src/generated/prisma/client';
import { db } from '../setup/db';

export const TEST_PASSWORD = 'Demo@1234';

const MS_PER_UNIT = { m: 60_000, h: 3_600_000, d: 86_400_000 };

/** '2d' is in two days, '-3h' was three hours ago. */
function timeFromNow(offset: string): Date {
  const [, amount, unit] = /^(-?\d+)([mhd])$/.exec(offset) ?? [];
  if (!amount || !unit) throw new Error(`Invalid offset "${offset}". Use e.g. "2d" or "-3h".`);
  return new Date(Date.now() + Number(amount) * MS_PER_UNIT[unit as keyof typeof MS_PER_UNIT]);
}

type UserOverrides = Partial<Prisma.UserUncheckedCreateInput>;

async function createUser(role: Role, overrides: UserOverrides): Promise<User & { role: Role }> {
  const user = await db.user.create({
    data: {
      name: 'Test User',
      email: `${randomUUID()}@demo.test`,
      passwordHash: await hashPassword(TEST_PASSWORD),
      timeZone: 'Asia/Kolkata',
      ...overrides,
      role,
    },
  });
  return { ...user, role };
}

export const createOrganizer = (overrides: UserOverrides = {}) =>
  createUser('ORGANIZER', overrides);

export const createParticipant = (overrides: UserOverrides = {}) =>
  createUser('PARTICIPANT', overrides);

interface EventOptions extends Partial<Prisma.EventUncheckedCreateInput> {
  startsIn?: string;
  durationH?: number;
}

/** Creates an organizer too, unless you pass an `organizerId`. */
export async function createEvent(options: EventOptions = {}): Promise<Event> {
  const { startsIn = '2d', durationH = 2, ...overrides } = options;
  const startAt = timeFromNow(startsIn);
  return db.event.create({
    data: {
      name: 'Test Event',
      description: 'An event for the tests',
      category: 'WORKSHOP',
      venue: 'Online',
      startAt,
      endAt: new Date(startAt.getTime() + durationH * MS_PER_UNIT.h),
      capacity: 10,
      ...overrides,
      organizerId: overrides.organizerId ?? (await createOrganizer()).id,
    },
  });
}

/** The fields that chk_registrations_state requires for each status. */
function stateFields(status: RegistrationStatus, at: Date) {
  switch (status) {
    case 'PENDING':
      return {};
    case 'APPROVED':
      return { decidedAt: at };
    case 'REJECTED':
      return { decidedAt: at, rejectionReason: 'Not suitable' };
    case 'CANCELLED':
      return { cancelledAt: at, cancelReason: 'BY_PARTICIPANT' };
  }
}

const COUNTER_CHANGE: Record<RegistrationStatus, Prisma.EventUpdateInput> = {
  PENDING: { pendingCount: { increment: 1 } },
  APPROVED: { approvedCount: { increment: 1 } },
  REJECTED: {},
  CANCELLED: {},
};

interface RegistrationOptions {
  status?: RegistrationStatus;
  eventId?: string;
  user?: User;
}

/** Keeps the event's seat counters correct. Creates the event and the participant if not given. */
export async function createRegistration(options: RegistrationOptions = {}): Promise<Registration> {
  const status = options.status ?? 'APPROVED';
  const user = options.user ?? (await createParticipant());
  const eventId = options.eventId ?? (await createEvent()).id;
  const registeredAt = new Date();

  const [registration] = await db.$transaction([
    db.registration.create({
      data: {
        eventId,
        userId: user.id,
        status,
        fullName: user.name,
        email: user.email,
        phone: '+919876543210',
        organization: 'Test Company',
        designation: 'Tester',
        consentAccepted: true,
        registeredAt,
        ...stateFields(status, registeredAt),
      },
    }),
    db.event.update({ where: { id: eventId }, data: COUNTER_CHANGE[status] }),
  ]);
  return registration;
}
