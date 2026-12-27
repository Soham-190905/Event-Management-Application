import { loginSchema, signupSchema } from '@event-portal/shared';
import type { Request, Response } from 'express';
import { currentUser } from '../../auth/currentUser';
import * as authService from './auth.service';

export const authController = {
  async signup(req: Request, res: Response) {
    const input = signupSchema.parse(req.body);
    res.status(201).json({ data: await authService.signup(input) });
  },

  async login(req: Request, res: Response) {
    const input = loginSchema.parse(req.body);
    res.json({ data: await authService.login(input) });
  },

  async me(req: Request, res: Response) {
    res.json({ data: await authService.me(currentUser(req)) });
  },

  /** The client discards the token. The server keeps no session, so there is nothing to delete. */
  logout(_req: Request, res: Response) {
    res.status(204).end();
  },
};
