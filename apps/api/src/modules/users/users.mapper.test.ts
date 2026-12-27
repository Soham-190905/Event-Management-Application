import { describe, expect, it } from 'vitest';
import { toUserDto } from './users.mapper';

describe('toUserDto', () => {
  it('T-AUTH-5: never contains the password hash', () => {
    const profile = {
      id: 'user-1',
      name: 'Asha Rao',
      email: 'asha@demo.test',
      role: 'PARTICIPANT',
      phone: null,
      organization: null,
      designation: null,
      timeZone: 'Asia/Kolkata',
    };
    expect(toUserDto({ ...profile, passwordHash: 'hash' } as typeof profile)).toEqual(profile);
  });
});
