export interface PendingSeats {
  pendingCount: number;
  startAt: Date;
  cancelledAt: Date | null;
}

export interface EventSeats extends PendingSeats {
  capacity: number;
  approvedCount: number;
}

/** The stored pendingCount still includes expired requests, so readers must use this instead. */
export function unexpiredPending(event: PendingSeats, now: Date): number {
  const canStillBeDecided = event.cancelledAt === null && now < event.startAt;
  return canStillBeDecided ? event.pendingCount : 0;
}

export function availableSeats(event: EventSeats, now: Date): number {
  return event.capacity - event.approvedCount - unexpiredPending(event, now);
}

export function isFull(event: EventSeats, now: Date): boolean {
  return availableSeats(event, now) === 0;
}
