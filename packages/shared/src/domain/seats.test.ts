import { describe, expect, it } from 'vitest';
import { availableSeats, isFull, unexpiredPending } from './seats';

const startAt = new Date('2027-01-10T10:00:00.000Z');
const justBefore = new Date('2027-01-10T09:59:59.999Z');
const event = { capacity: 10, approvedCount: 6, pendingCount: 4, startAt, cancelledAt: null };

describe('seat helpers', () => {
  it('count pending requests until 1 ms before the start', () => {
    expect(unexpiredPending(event, justBefore)).toBe(4);
    expect(availableSeats(event, justBefore)).toBe(0);
    expect(isFull(event, justBefore)).toBe(true);
  });

  it('ignore pending requests from exactly the start', () => {
    expect(unexpiredPending(event, startAt)).toBe(0);
    expect(availableSeats(event, startAt)).toBe(4);
    expect(isFull(event, startAt)).toBe(false);
  });

  it('ignore pending requests of a cancelled event', () => {
    const cancelled = { ...event, cancelledAt: new Date('2027-01-09T10:00:00Z') };
    expect(unexpiredPending(cancelled, justBefore)).toBe(0);
  });

  it('is not full with one seat left', () => {
    expect(isFull({ ...event, pendingCount: 3 }, justBefore)).toBe(false);
  });
});
