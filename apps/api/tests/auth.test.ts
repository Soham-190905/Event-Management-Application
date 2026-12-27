import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import { verifyPassword } from '../src/auth/passwords';
import { verifyAccessToken } from '../src/auth/tokens';
import { createParticipant, TEST_PASSWORD } from './helpers/factories';
import { db } from './setup/db';

vi.mock('../src/auth/passwords', { spy: true }); // the real functions, but their calls are counted

const app = createApp();
const signupBody = {
  name: 'Asha Rao',
  email: 'asha@demo.test',
  password: TEST_PASSWORD,
  role: 'PARTICIPANT',
};

let clients = 0;
/** Every call is a new client, so only the rate limit tests reach the limit. */
const newIp = () => `10.0.0.${++clients}`;

const post = (path: 'signup' | 'login', body: object, ip = newIp()) =>
  request(app).post(`/api/v1/auth/${path}`).set('X-Forwarded-For', ip).send(body);

describe('POST /auth/signup', () => {
  it('creates the user and logs them in', async () => {
    const res = await post('signup', {
      ...signupBody,
      email: ' Asha@Demo.TEST ',
      organization: 'Demo Ltd',
      timeZone: 'Asia/Kolkata',
    });

    expect(res.status).toBe(201);
    const user = await db.user.findUniqueOrThrow({ where: { email: 'asha@demo.test' } });
    expect(res.body.data.user).toEqual({
      id: user.id,
      name: 'Asha Rao',
      email: 'asha@demo.test',
      role: 'PARTICIPANT',
      phone: null,
      organization: 'Demo Ltd',
      designation: null,
      timeZone: 'Asia/Kolkata',
    });
    expect(verifyAccessToken(res.body.data.token)).toEqual({ sub: user.id, role: 'PARTICIPANT' });
    expect(Date.parse(res.body.data.expiresAt)).toBeGreaterThan(Date.now());
  });

  it('T-AUTH-5: stores only a hash and never returns it', async () => {
    const res = await post('signup', signupBody);
    const { passwordHash } = await db.user.findUniqueOrThrow({
      where: { email: signupBody.email },
    });
    expect(await verifyPassword(TEST_PASSWORD, passwordHash)).toBe(true);
    expect(res.text).not.toContain(passwordHash);
    expect(res.text).not.toContain('passwordHash');
  });

  it('uses UTC without a valid time zone', async () => {
    const res = await post('signup', { ...signupBody, timeZone: 'Mars/Base' });
    expect(res.status).toBe(201);
    expect(res.body.data.user.timeZone).toBe('UTC');
  });

  it('T-AUTH-5: refuses an email that already exists, in any letter case', async () => {
    await createParticipant({ email: signupBody.email });
    const res = await post('signup', { ...signupBody, email: 'ASHA@demo.test' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_ALREADY_EXISTS');
  });

  it('creates one account for two signups at the same moment', async () => {
    const responses = await Promise.all([post('signup', signupBody), post('signup', signupBody)]);
    expect(responses.map((res) => res.status).sort()).toEqual([201, 409]);
    expect(await db.user.count()).toBe(1);
  });

  it('T-AUTH-5: refuses a weak password', async () => {
    const res = await post('signup', { ...signupBody, password: 'abcdefgh' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatchObject({
      code: 'VALIDATION_ERROR',
      details: [{ field: 'password', message: 'Include at least one digit' }],
    });
    expect(await db.user.count()).toBe(0);
  });
});

describe('POST /auth/login', () => {
  it('returns a token and the profile, but not the password hash', async () => {
    const user = await createParticipant({ email: 'asha@demo.test' });
    const res = await post('login', { email: 'Asha@Demo.test', password: TEST_PASSWORD });
    expect(res.status).toBe(200);
    expect(res.body.data.user).toMatchObject({ id: user.id, email: 'asha@demo.test' });
    expect(verifyAccessToken(res.body.data.token)?.sub).toBe(user.id);
    expect(res.text).not.toContain('passwordHash');
  });

  it.each([
    ['saves a new time zone', 'Europe/London', 'Europe/London'],
    ['keeps the old time zone if the new one is invalid', 'Mars/Base', 'Asia/Kolkata'],
    ['keeps the old time zone if none is sent', undefined, 'Asia/Kolkata'],
  ])('%s', async (_case, timeZone, expected) => {
    const { id, email } = await createParticipant({ timeZone: 'Asia/Kolkata' });
    const res = await post('login', { email, password: TEST_PASSWORD, timeZone });
    expect(res.body.data.user.timeZone).toBe(expected);
    expect(await db.user.findUniqueOrThrow({ where: { id } })).toMatchObject({
      timeZone: expected,
    });
  });

  it('T-AUTH-5: answers a wrong password and an unknown email the same way', async () => {
    const { email } = await createParticipant();
    vi.mocked(verifyPassword).mockClear();

    const wrongPassword = await post('login', { email, password: 'Wrong@1234' });
    const unknownEmail = await post('login', { email: 'nobody@demo.test', password: 'Wrong@1234' });

    for (const res of [wrongPassword, unknownEmail]) {
      expect(res.status).toBe(401);
      expect(res.body.error).toEqual({
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid email or password',
        requestId: res.headers['x-request-id'],
      });
    }
    // Without the second check, a faster answer would reveal that the email is unknown.
    expect(verifyPassword).toHaveBeenCalledTimes(2);
  });
});

describe('rate limit', () => {
  it('allows 10 signups and logins per minute for each IP address', async () => {
    const ip = newIp();
    const statuses: number[] = [];
    for (let attempt = 0; attempt < 10; attempt++) {
      // A new port each time, as App Service sends it. Empty bodies need no database.
      const res = await post(attempt % 2 ? 'login' : 'signup', {}, `${ip}:${5000 + attempt}`);
      statuses.push(res.status);
    }
    expect(statuses).toEqual(Array(10).fill(400));

    const blocked = await post('login', {}, ip);
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('RATE_LIMITED');
    expect((await post('login', {})).status).toBe(400); // another client isn't affected
  });
});
