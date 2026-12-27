import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate';
import { authRateLimit } from '../../middleware/rateLimit';
import { authController } from './auth.controller';

export const authRouter = Router();

authRouter.post('/signup', authRateLimit, authController.signup);
authRouter.post('/login', authRateLimit, authController.login);
authRouter.get('/me', authenticate, authController.me);
authRouter.post('/logout', authenticate, authController.logout);
