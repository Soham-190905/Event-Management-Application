import { describe, expect, it } from 'vitest';
import { withoutPort } from './rateLimit';

describe('withoutPort', () => {
  it.each([
    ['203.0.113.7', '203.0.113.7'],
    ['203.0.113.7:50123', '203.0.113.7'],
    ['2001:db8::1', '2001:db8::1'],
    ['[2001:db8::1]:50123', '2001:db8::1'],
    ['::ffff:203.0.113.7', '::ffff:203.0.113.7'],
  ])('turns %s into %s', (address, expected) => {
    expect(withoutPort(address)).toBe(expected);
  });
});
