const TEST_DATABASE = 'event_portal_test';

/**
 * The tests erase their database, so this accepts only a server on localhost and always switches to
 * the test database. Anything unusual is refused. The messages never contain the address, because it
 * holds a password.
 */
export function toTestDatabaseUrl(url: string | undefined): string {
  if (!url) throw new Error('DATABASE_URL is not set. See docs/dev-setup.md, step 3.');

  const isLocal = /^sqlserver:\/\/localhost(:\d+)?;/i.test(url);
  const hasOtherServer = /;\s*(server|servername|host|data source)\s*=/i.test(url);
  if (!isLocal || hasOtherServer) {
    throw new Error('The API tests erase their database, so they only run against localhost.');
  }

  const databaseNames = url.match(/;\s*(database|databasename|initial catalog)\s*=/gi) ?? [];
  if (databaseNames.length !== 1 || !/;database=[^;{}]+(;|$)/.test(url)) {
    throw new Error('DATABASE_URL must contain ";database=<name>" exactly once.');
  }
  return url.replace(/;database=[^;]+/, `;database=${TEST_DATABASE}`);
}
