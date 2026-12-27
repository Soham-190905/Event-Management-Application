import { describe, expect, it } from 'vitest';
import { effectiveRegistrationStatus, holdsSeat } from './registrationStatus';

const startAt = new Date('2027-01-10T10:00:00.000Z');
const justBefore = new Date('2027-01-10T09:59:59.999Z');
const justAfter = new Date('2027-01-10T10:00:00.001Z');

describe('effectiveRegistrationStatus', () => {
  it('keeps a pending request PENDING until 1 ms before the start', () => {
    expect(effectiveRegistrationStatus('PENDING', startAt, justBefore)).toBe('PENDING');
  });

  it('shows a pending request as EXPIRED exactly at the start and afterwards', () => {
    expect(effectiveRegistrationStatus('PENDING', startAt, startAt)).toBe('EXPIRED');
    expect(effectiveRegistrationStatus('PENDING', startAt, justAfter)).toBe('EXPIRED');
  });

  it.each(['APPROVED', 'REJECTED', 'CANCELLED'] as const)('never changes %s', (status) => {
    expect(effectiveRegistrationStatus(status, startAt, justBefore)).toBe(status);
    expect(effectiveRegistrationStatus(status, startAt, startAt)).toBe(status);
  });
});

describe('holdsSeat', () => {
  it.each([
    ['PENDING', true, false],
    ['APPROVED', true, true],
    ['REJECTED', false, false],
    ['CANCELLED', false, false],
  ] as const)('%s: before the start %s, exactly at the start %s', (status, before, atStart) => {
    expect(holdsSeat(status, startAt, justBefore)).toBe(before);
    expect(holdsSeat(status, startAt, startAt)).toBe(atStart);
  });
});
