import { describe, expect, it } from 'vitest';
import { deriveEventStatus } from './eventStatus';

const event = {
  startAt: new Date('2027-01-10T10:00:00.000Z'),
  endAt: new Date('2027-01-10T14:00:00.000Z'),
  cancelledAt: null,
};

describe('deriveEventStatus', () => {
  it.each([
    ['1 ms before the start', '2027-01-10T09:59:59.999Z', 'UPCOMING'],
    ['exactly at the start', '2027-01-10T10:00:00.000Z', 'ONGOING'],
    ['1 ms after the start', '2027-01-10T10:00:00.001Z', 'ONGOING'],
    ['1 ms before the end', '2027-01-10T13:59:59.999Z', 'ONGOING'],
    ['exactly at the end', '2027-01-10T14:00:00.000Z', 'ONGOING'],
    ['1 ms after the end', '2027-01-10T14:00:00.001Z', 'COMPLETED'],
  ])('%s → %s is %s', (_moment, now, expected) => {
    expect(deriveEventStatus(event, new Date(now))).toBe(expected);
  });

  it.each(['2027-01-10T09:00:00Z', '2027-01-10T12:00:00Z', '2027-01-10T15:00:00Z'])(
    'a cancelled event stays CANCELLED at %s',
    (now) => {
      const cancelled = { ...event, cancelledAt: new Date('2027-01-09T10:00:00Z') };
      expect(deriveEventStatus(cancelled, new Date(now))).toBe('CANCELLED');
    },
  );
});
