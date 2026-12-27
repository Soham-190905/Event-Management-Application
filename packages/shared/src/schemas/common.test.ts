import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { EventCategory } from '../enums';
import {
  csvListSchema,
  ianaTimeZoneSchema,
  idParamSchema,
  paginationSchema,
  phoneSchema,
} from './common';

describe('paginationSchema', () => {
  it('uses page 1 with 12 items by default', () => {
    expect(paginationSchema.parse({})).toEqual({ page: 1, pageSize: 12 });
  });

  it('converts text from the query string', () => {
    expect(paginationSchema.parse({ page: '2', pageSize: '100' })).toEqual({
      page: 2,
      pageSize: 100,
    });
  });

  it.each([{ page: '0' }, { page: '1.5' }, { page: 'x' }, { pageSize: '0' }, { pageSize: '101' }])(
    'rejects %o',
    (query) => {
      expect(paginationSchema.safeParse(query).success).toBe(false);
    },
  );
});

describe('phoneSchema', () => {
  it('removes spaces and dashes', () => {
    expect(phoneSchema.parse('+91 98765-43210')).toBe('+919876543210');
  });

  it.each(['1234567890', '123456789012345'])('accepts %s', (phone) => {
    expect(phoneSchema.safeParse(phone).success).toBe(true);
  });

  it.each(['123456789', '1234567890123456', '98765abcde', '98+7654321012', ''])(
    'rejects "%s"',
    (phone) => {
      expect(phoneSchema.safeParse(phone).success).toBe(false);
    },
  );
});

describe('csvListSchema', () => {
  const categories = csvListSchema(z.enum(EventCategory));

  it('splits the list and ignores spaces and empty items', () => {
    expect(categories.parse('WORKSHOP, MEETUP,')).toEqual(['WORKSHOP', 'MEETUP']);
  });

  it('rejects an unknown value', () => {
    expect(categories.safeParse('WORKSHOP,PARTY').success).toBe(false);
  });
});

describe('ianaTimeZoneSchema', () => {
  it.each(['Asia/Kolkata', 'UTC'])('accepts %s', (zone) => {
    expect(ianaTimeZoneSchema.safeParse(zone).success).toBe(true);
  });

  it.each(['Mars/Base', '+05:30', ''])('rejects "%s"', (zone) => {
    expect(ianaTimeZoneSchema.safeParse(zone).success).toBe(false);
  });
});

describe('idParamSchema', () => {
  it('accepts only a UUID', () => {
    expect(idParamSchema.safeParse({ id: '3f0c8a52-6c1e-4b8e-9d55-0a6f5c2b7e11' }).success).toBe(
      true,
    );
    expect(idParamSchema.safeParse({ id: '42' }).success).toBe(false);
  });
});
