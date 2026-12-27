import type { Role } from '@event-portal/shared';
import { signAccessToken } from '../../src/auth/tokens';

/** Headers for a logged-in user: `request(app).get('/api/v1/events').set(as(organizer))`. */
export function as(user: { id: string; role: Role }): { Authorization: string } {
  return { Authorization: `Bearer ${signAccessToken(user).token}` };
}
