import { pino } from 'pino';
import { expect, it } from 'vitest';
import { loggerOptions } from './logger';

it('never writes tokens, passwords or request bodies', () => {
  const lines: string[] = [];
  const logger = pino(
    { ...loggerOptions, level: 'info' },
    { write: (line: string) => void lines.push(line) },
  );
  const syntaxError = Object.assign(new SyntaxError('Unexpected token'), { body: 'hidden-body' });

  logger.info({
    req: { headers: { authorization: 'Bearer hidden-token', 'x-job-token': 'hidden-job' } },
    password: 'hidden-1',
    user: { password: 'hidden-2' },
    err: syntaxError,
  });

  expect(lines.join()).toContain('Unexpected token');
  expect(lines.join()).not.toContain('hidden');
});
