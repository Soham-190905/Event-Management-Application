import type { Role } from '@event-portal/shared';
import type { AuthUser } from '../../auth/currentUser';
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

export function findProfileById(db: Db, id: string): Promise<UserProfile | null> {
  return db.user.findUnique({ where: { id }, select: PROFILE });
}

/** Runs on every request with a token, so it reads only what the other modules need. */
export async function findAuthUserById(db: Db, id: string): Promise<AuthUser | null> {
  const user = await db.user.findUnique({
    where: { id },
    select: { id: true, name: true, email: true, role: true, timeZone: true },
  });
  return user && { ...user, role: user.role as Role }; // chk_users_role allows only these values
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
