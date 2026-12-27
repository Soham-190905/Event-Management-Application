import type { Event, Prisma, Registration } from '../../generated/prisma/client';

// The other modules can already call these functions. They queue no email until M3 fills them in (M3-03, M3-09).

type Tx = Prisma.TransactionClient;

export type RegistrationWithEvent = Registration & { event: Event };

/** A seat holder of a cancelled event (database design §3.6, W6). */
export type EventRecipient = Pick<Registration, 'id' | 'userId' | 'email' | 'fullName'>;

/** Only the fields that changed, with their new values. */
export type EventChanges = Partial<Pick<Event, 'startAt' | 'endAt' | 'venue'>>;

export async function onRegistered(_tx: Tx, _reg: Registration, _event: Event): Promise<void> {}

export async function onApproved(_tx: Tx, _reg: RegistrationWithEvent): Promise<void> {}

export async function onRejected(
  _tx: Tx,
  _reg: RegistrationWithEvent,
  _reason: string,
): Promise<void> {}

export async function onCancelledByOrganizer(_tx: Tx, _reg: RegistrationWithEvent): Promise<void> {}

export async function onEventCancelled(
  _tx: Tx,
  _event: Event,
  _recipients: EventRecipient[],
): Promise<void> {}

export async function onEventUpdated(
  _tx: Tx,
  _event: Event,
  _changes: EventChanges,
  _affectedUserIds: string[],
): Promise<void> {}
