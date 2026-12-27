import { z } from 'zod';
import { Role } from '../enums';
import {
  designationSchema,
  ianaTimeZoneSchema,
  optionalText,
  organizationSchema,
  personNameSchema,
  phoneSchema,
} from './common';

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(255, 'Enter at most 255 characters')
  .pipe(z.email('Enter a valid email address'));

const newPasswordSchema = z
  .string()
  .min(8, 'Enter at least 8 characters')
  .max(72, 'Enter at most 72 characters') // bcrypt ignores everything after 72 bytes
  .regex(/\p{L}/u, 'Include at least one letter')
  .regex(/[0-9]/, 'Include at least one digit');

/** An invalid time zone is ignored: it must never block a login or signup. */
const optionalTimeZone = ianaTimeZoneSchema.optional().catch(undefined);

export const signupSchema = z.object({
  name: personNameSchema,
  email: emailSchema,
  password: newPasswordSchema,
  role: z.enum(Role),
  phone: optionalText(phoneSchema),
  organization: optionalText(organizationSchema),
  designation: optionalText(designationSchema),
  timeZone: optionalTimeZone,
});
export type SignupInput = z.infer<typeof signupSchema>;

/** The password rules aren't checked here: a wrong password must always give INVALID_CREDENTIALS. */
export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Enter your password'),
  timeZone: optionalTimeZone,
});
export type LoginInput = z.infer<typeof loginSchema>;
