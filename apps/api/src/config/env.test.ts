import { describe, expect, it } from 'vitest';
import { EnvSchema } from './env';

const valid = {
  DATABASE_URL: 'sqlserver://localhost:1433;database=event_portal_test',
  CORS_ORIGIN: 'http://localhost:5173, https://portal.example',
  APP_BASE_URL: 'http://localhost:5173',
  JWT_SECRET: 'x'.repeat(32),
  EMAIL_ENABLED: 'false',
};
const invalidFields = (input: object) =>
  EnvSchema.safeParse(input).error?.issues.map((issue) => issue.path.join('.'));

describe('EnvSchema', () => {
  it('fills in the defaults and splits CORS_ORIGIN', () => {
    expect(EnvSchema.parse(valid)).toMatchObject({
      PORT: 4000,
      JWT_EXPIRES_IN: '8h',
      EMAIL_ENABLED: false,
      EMAIL_SKIP_RESERVED_DOMAINS: true,
      CORS_ORIGIN: ['http://localhost:5173', 'https://portal.example'],
    });
  });

  it.each([undefined, '', 'x'.repeat(31)])('refuses to start with JWT_SECRET "%s"', (secret) => {
    expect(invalidFields({ ...valid, JWT_SECRET: secret })).toEqual(['JWT_SECRET']);
  });

  it('requires a database address', () => {
    expect(invalidFields({ ...valid, DATABASE_URL: undefined })).toEqual(['DATABASE_URL']);
  });

  it('requires SMTP settings when email is on', () => {
    expect(invalidFields({ ...valid, EMAIL_ENABLED: 'true' })).toEqual(['SMTP_URL']);
  });

  it('requires a sender for the fallback provider', () => {
    const input = { ...valid, SMTP_FALLBACK_URL: 'smtps://smtp.example' };
    expect(invalidFields(input)).toEqual(['EMAIL_FROM_FALLBACK']);
  });
});
