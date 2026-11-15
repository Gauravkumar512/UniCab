import { Router } from 'express';

import {
  changePassword,
  forgotPassword,
  login,
  logout,
  me,
  refresh,
  register,
  resend,
  resetPassword,
  updateProfile,
  verify,
} from '../controllers/authController';
import { requireAuth } from '../middleware/auth';

export const authRouter = Router();

authRouter.post('/register', register);
authRouter.post('/login', login);
authRouter.post('/verify', verify);
authRouter.post('/resend', resend);
authRouter.post('/forgot-password', forgotPassword);
authRouter.post('/reset-password', resetPassword);
authRouter.post('/refresh', refresh);
authRouter.post('/logout', logout);
authRouter.get('/me', requireAuth, me);
authRouter.patch('/profile', requireAuth, updateProfile);
authRouter.post('/change-password', requireAuth, changePassword);
