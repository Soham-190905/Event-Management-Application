import bcrypt from 'bcryptjs';
import { env } from '../config/env';

const COST = env.NODE_ENV === 'test' ? 4 : 10; // fast tests; production always uses 10

export const hashPassword = (plain: string): Promise<string> => bcrypt.hash(plain, COST);

export const verifyPassword = (plain: string, hash: string): Promise<boolean> =>
  bcrypt.compare(plain, hash);
