import type { Role, UserDto } from '@event-portal/shared';
import type { UserProfile } from './users.repository';

/** Lists every field, so a column such as the password hash can never slip into a response. */
export function toUserDto(user: UserProfile): UserDto {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role as Role, // the database allows only these values (chk_users_role)
    phone: user.phone,
    organization: user.organization,
    designation: user.designation,
    timeZone: user.timeZone,
  };
}
