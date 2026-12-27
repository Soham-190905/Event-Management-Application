import { z } from 'zod';

export const EnvSchema = z.object({
  VITE_API_BASE_URL: z.url(),
  VITE_USE_MSW: z.stringbool().default(false),
});

export const env = EnvSchema.parse(import.meta.env);
