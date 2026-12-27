import { z } from 'zod';

export const EnvSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(4000),
    DATABASE_URL: z.string().min(1),
    CORS_ORIGIN: z
      .string()
      .min(1)
      .transform((origins) => origins.split(',').map((origin) => origin.trim())),
    APP_BASE_URL: z.url(),
    JWT_SECRET: z.string().min(32),
    JWT_EXPIRES_IN: z.string().default('8h'),
    EMAIL_ENABLED: z.stringbool().default(true),
    SMTP_URL: z.string().min(1).optional(),
    EMAIL_FROM: z.string().min(3).optional(),
    SMTP_FALLBACK_URL: z.string().min(1).optional(),
    EMAIL_FROM_FALLBACK: z.string().min(3).optional(),
    EMAIL_OVERRIDE_TO: z.email().optional(),
    EMAIL_SKIP_RESERVED_DOMAINS: z.stringbool().default(true), // false only where Mailpit catches all mail
    EMAIL_WORKER_INTERVAL_MS: z.coerce.number().int().min(1000).default(10_000),
    JOB_TOKEN: z.string().min(32).optional(),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
  })
  .refine((env) => !env.EMAIL_ENABLED || (env.SMTP_URL && env.EMAIL_FROM), {
    path: ['SMTP_URL'],
    message: 'SMTP_URL and EMAIL_FROM required when EMAIL_ENABLED',
  })
  .refine((env) => !env.SMTP_FALLBACK_URL || env.EMAIL_FROM_FALLBACK, {
    path: ['EMAIL_FROM_FALLBACK'],
    message: 'Required with SMTP_FALLBACK_URL',
  });

export const env = EnvSchema.parse(process.env);
