import { Router } from 'express';
import { loginController, logoutController } from '@/controllers/auth.controller.js';

export const authRouter = Router();

authRouter.post('/login', loginController);
authRouter.post('/logout', logoutController);
