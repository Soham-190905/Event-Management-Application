import type { AuthUser } from '../auth/currentUser';

declare global {
  namespace Express {
    interface Request {
      /** Set by `authenticate`. Read it with `currentUser(req)`. */
      user?: AuthUser;
    }
  }
}
