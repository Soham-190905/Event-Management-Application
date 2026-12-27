import { describe, expect, it } from 'vitest';
import { intervalsOverlap } from './schedule';

const at = (time: string) => new Date(`2027-01-10T${time}Z`);
const interval = (start: string, end: string) => ({ start: at(start), end: at(end) });
const base = interval('10:00:00.000', '12:00:00.000');

describe('intervalsOverlap', () => {
  it.each([
    ['identical', base, true],
    ['partly overlapping', interval('11:00:00.000', '13:00:00.000'), true],
    ['fully inside', interval('10:30:00.000', '11:00:00.000'), true],
    ['overlapping by 1 ms', interval('11:59:59.999', '13:00:00.000'), true],
    ['back-to-back', interval('12:00:00.000', '13:00:00.000'), false],
    ['separate', interval('13:00:00.000', '14:00:00.000'), false],
  ])('%s → in both directions', (_name, other, expected) => {
    expect(intervalsOverlap(base, other)).toBe(expected);
    expect(intervalsOverlap(other, base)).toBe(expected);
  });
});
