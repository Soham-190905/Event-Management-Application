import type { Prisma } from '../../generated/prisma/client';
import type { Db } from '../../lib/prisma';

/** Every column a user may see. The password hash is left out on purpose. */
const PROFILE = {
  id: true,
  name: true,
  email: true,
  role: true,
  phone: true,
  organization: true,
  designation: true,
  timeZone: true,
} satisfies Prisma.UserSelect;

export type UserProfile = Prisma.UserGetPayload<{ select: typeof PROFILE }>;

export function create(db: Db, data: Prisma.UserCreateInput): Promise<UserProfile> {
  return db.user.create({ data, select: PROFILE });
}

/** Only for login: the one query that reads the password hash. */
export function findByEmailWithPasswordHash(
  db: Db,
  email: string,
): Promise<(UserProfile & { passwordHash: string }) | null> {
  return db.user.findUnique({ where: { email }, select: { ...PROFILE, passwordHash: true } });
}

export function updateTimeZone(db: Db, id: string, timeZone: string): Promise<UserProfile> {
  return db.user.update({ where: { id }, data: { timeZone }, select: PROFILE });
}
