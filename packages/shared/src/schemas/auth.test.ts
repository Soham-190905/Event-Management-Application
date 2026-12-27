import { describe, expect, it } from 'vitest';
import { loginSchema, signupSchema } from './auth';

const signup = {
  name: 'Asha Rao',
  email: 'asha@demo.test',
  password: 'Demo@1234',
  role: 'PARTICIPANT',
};
const messagesFor = (input: object) =>
  signupSchema.safeParse(input).error?.issues.map((issue) => issue.message);

describe('signupSchema', () => {
  it('accepts the required fields alone', () => {
    expect(signupSchema.parse(signup)).toEqual(signup);
  });

  it('trims and lower-cases the email', () => {
    expect(signupSchema.parse({ ...signup, email: ' Asha@Demo.TEST ' }).email).toBe(
      'asha@demo.test',
    );
  });

  it.each([
    ['Abc1234', 'Enter at least 8 characters'],
    [`a1${'x'.repeat(71)}`, 'Enter at most 72 characters'],
    ['12345678', 'Include at least one letter'],
    ['abcdefgh', 'Include at least one digit'],
  ])('rejects the password "%s"', (password, message) => {
    expect(messagesFor({ ...signup, password })).toEqual([message]);
  });

  it.each(['Abcd1234', `a1${'x'.repeat(70)}`])('accepts the password "%s"', (password) => {
    expect(signupSchema.safeParse({ ...signup, password }).success).toBe(true);
  });

  it.each([
    ['name', 'A'],
    ['name', 'A'.repeat(101)],
    ['email', 'not-an-email'],
    ['email', `${'a'.repeat(250)}@demo.test`],
    ['role', 'ADMIN'],
    ['phone', '123'],
    ['organization', 'A'],
    ['designation', 'A'.repeat(101)],
  ])('rejects an invalid %s: "%s"', (field, value) => {
    const result = signupSchema.safeParse({ ...signup, [field]: value });
    expect(result.error?.issues[0]?.path).toEqual([field]);
  });

  it('treats blank optional fields as not given', () => {
    const result = signupSchema.parse({
      ...signup,
      phone: '',
      organization: '  ',
      designation: '',
    });
    expect(result.phone).toBeUndefined();
    expect(result.organization).toBeUndefined();
    expect(result.designation).toBeUndefined();
  });

  it('shows the phone message, not a generic one', () => {
    expect(messagesFor({ ...signup, phone: '123' })).toEqual([
      'Enter a phone number with 10 to 15 digits',
    ]);
  });

  it('keeps a valid time zone and ignores an invalid one', () => {
    expect(signupSchema.parse({ ...signup, timeZone: 'Asia/Kolkata' }).timeZone).toBe(
      'Asia/Kolkata',
    );
    expect(signupSchema.parse({ ...signup, timeZone: 'Mars/Base' }).timeZone).toBeUndefined();
  });
});

describe('loginSchema', () => {
  it('does not apply the password rules', () => {
    expect(loginSchema.safeParse({ email: 'asha@demo.test', password: 'x' }).success).toBe(true);
  });

  it('requires a password', () => {
    expect(loginSchema.safeParse({ email: 'asha@demo.test', password: '' }).success).toBe(false);
  });

  it('ignores an invalid time zone', () => {
    const login = { email: 'asha@demo.test', password: 'x', timeZone: 42 };
    expect(loginSchema.parse(login).timeZone).toBeUndefined();
  });
});
