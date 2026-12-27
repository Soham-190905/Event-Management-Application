import { z } from 'zod';

const DEFAULT_PAGE_SIZE = 12;
const MAX_PAGE_SIZE = 100;
const MAX_TIME_ZONE_LENGTH = 64;
const PHONE_PATTERN = /^\+?[0-9]{10,15}$/;

/** Query parameters arrive as text, so numbers are converted first. */
export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
});

export const sortOrderSchema = z.enum(['asc', 'desc']);
export type SortOrder = z.infer<typeof sortOrderSchema>;

export const idParamSchema = z.object({ id: z.uuid() });

/** Turns "A,B" into ['A', 'B'] and checks every item. */
export function csvListSchema<T extends z.ZodType<unknown, string>>(item: T) {
  return z
    .string()
    .transform((text) =>
      text
        .split(',')
        .map((part) => part.trim())
        .filter((part) => part !== ''),
    )
    .pipe(z.array(item));
}

function isIanaTimeZone(timeZone: string): boolean {
  // Intl also accepts offsets such as "+05:30", which aren't zone names.
  if (!/^[A-Za-z]/.test(timeZone)) return false;
  try {
    new Intl.DateTimeFormat('en', { timeZone });
    return true;
  } catch {
    return false;
  }
}

export const ianaTimeZoneSchema = z
  .string()
  .max(MAX_TIME_ZONE_LENGTH)
  .refine(isIanaTimeZone, 'Enter a valid time zone');

/** Spaces and dashes are removed before the check, so the result holds only digits and "+". */
export const phoneSchema = z
  .string()
  .transform((phone) => phone.replace(/[\s-]/g, ''))
  .pipe(z.string().regex(PHONE_PATTERN, 'Enter a phone number with 10 to 15 digits'));

export const personNameSchema = z
  .string()
  .trim()
  .min(2, 'Enter at least 2 characters')
  .max(100, 'Enter at most 100 characters');

export const organizationSchema = z
  .string()
  .trim()
  .min(2, 'Enter at least 2 characters')
  .max(150, 'Enter at most 150 characters');

export const designationSchema = z
  .string()
  .trim()
  .min(2, 'Enter at least 2 characters')
  .max(100, 'Enter at most 100 characters');

/** Forms send an empty optional field as "", which means "not given". */
export function optionalText<T extends z.ZodType<string, string>>(schema: T) {
  return z
    .string()
    .transform((text) => (text.trim() === '' ? undefined : text))
    .pipe(schema.optional())
    .optional();
}
