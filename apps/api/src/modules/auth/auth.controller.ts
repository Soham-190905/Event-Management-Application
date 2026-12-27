import { loginSchema, signupSchema } from '@event-portal/shared';
import type { Request, Response } from 'express';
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
};
