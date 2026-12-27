import { describe, expect, it } from 'vitest';
import { toTestDatabaseUrl } from './testDatabaseUrl';

describe('toTestDatabaseUrl', () => {
  it.each(['event_portal', 'event_portal_test'])('switches %s to the test database', (name) => {
    expect(
      toTestDatabaseUrl(`sqlserver://localhost:1433;database=${name};user=u;encrypt=true`),
    ).toBe('sqlserver://localhost:1433;database=event_portal_test;user=u;encrypt=true');
  });

  it.each([
    ['nothing', undefined],
    ['Azure', 'sqlserver://portal.database.windows.net:1433;database=event_portal'],
    ['a server that starts with localhost', 'sqlserver://localhost.example.com;database=x'],
    ['a second server', 'sqlserver://localhost;database=x;server=portal.database.windows.net'],
    ['no database', 'sqlserver://localhost:1433;user=u'],
    ['two databases', 'sqlserver://localhost;database=x;initial catalog=y'],
    ['a database inside the password', 'sqlserver://localhost;password={a;database=x};database=y'],
  ])('refuses %s', (_case, url) => {
    expect(() => toTestDatabaseUrl(url)).toThrow();
  });

  it('never shows the address in the message', () => {
    const url = 'sqlserver://other;database=x;password=hidden';
    expect(() => toTestDatabaseUrl(url)).toThrow(/^(?!.*hidden)/);
  });
});
