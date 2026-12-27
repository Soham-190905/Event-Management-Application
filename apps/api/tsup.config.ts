import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/server.ts'],
  format: 'esm',
  target: 'node24',
  sourcemap: true,
  noExternal: ['@event-portal/shared'], // it's TypeScript source, so Node can't load it directly
});
