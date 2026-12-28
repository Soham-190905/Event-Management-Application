import type { AuthSessionDto, LoginInput, SignupInput, UserDto } from '@event-portal/shared';
import type { AuthUser } from '../../auth/currentUser';
import { hashPassword, verifyPassword } from '../../auth/passwords';
import { signAccessToken } from '../../auth/tokens';
import { AppError } from '../../errors/AppError';
import { prisma } from '../../lib/prisma';
import { isUniqueViolation } from '../../lib/transaction';
import { toUserDto } from '../users/users.mapper';
import * as usersRepo from '../users/users.repository';

/** The hash of a random value that nobody knows, with the same cost as real password hashes. */
const DUMMY_HASH = '$2b$10$h26Y9zJjtdqehd15HiNg8.52TxMvKAYBaQD2sCVbkWPUbYdmkE1ZK';

function startSession(profile: usersRepo.UserProfile): AuthSessionDto {
  const user = toUserDto(profile);
  return { ...signAccessToken(user), user };
}

export async function signup({ password, ...profile }: SignupInput): Promise<AuthSessionDto> {
  const passwordHash = await hashPassword(password);
  try {
    return startSession(await usersRepo.create(prisma, { ...profile, passwordHash }));
  } catch (err) {
    // The email is the only unique value a client can choose. Checking it first would still
    // let two signups at the same moment through, so the database decides.
    if (isUniqueViolation(err)) throw new AppError('EMAIL_ALREADY_EXISTS', { cause: err });
    throw err;
  }
}

export async function login({ email, password, timeZone }: LoginInput): Promise<AuthSessionDto> {
  const user = await usersRepo.findByEmailWithPasswordHash(prisma, email);
  // Unknown emails take as long as wrong passwords, so the time doesn't reveal who has an account.
  const isPasswordCorrect = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !isPasswordCorrect) throw new AppError('INVALID_CREDENTIALS');

  return startSession(timeZone ? await usersRepo.updateTimeZone(prisma, user.id, timeZone) : user);
}

/** Loads the full profile, because the user on the request has no phone, organization or designation. */
export async function me(user: AuthUser): Promise<UserDto> {
  const profile = await usersRepo.findProfileById(prisma, user.id);
  if (!profile) throw new AppError('UNAUTHENTICATED');
  return toUserDto(profile);
}
