import { Router } from 'express';
import { authRateLimit } from '../../middleware/rateLimit';
import { authController } from './auth.controller';

export const authRouter = Router();

authRouter.post('/signup', authRateLimit, authController.signup);
authRouter.post('/login', authRateLimit, authController.login);
