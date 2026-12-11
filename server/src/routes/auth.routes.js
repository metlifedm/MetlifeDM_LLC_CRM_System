import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import {
  bootstrapController,
  changePasswordController,
  loginController,
  logoutAllController,
  logoutController,
  meController,
  refreshController,
} from '../controllers/auth.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { bootstrapSchema, changePasswordSchema, loginSchema } from '../validation/auth.schemas.js';

const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: {
    success: false,
    error: {
      code: 'AUTH_RATE_LIMIT_EXCEEDED',
      message: 'Too many authentication attempts. Please try again later.',
    },
  },
});

const bootstrapRateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
});

export const authRouter = Router();

authRouter.post('/bootstrap', bootstrapRateLimiter, validate(bootstrapSchema), bootstrapController);
authRouter.post('/login', authRateLimiter, validate(loginSchema), loginController);
authRouter.post('/refresh', authRateLimiter, refreshController);
authRouter.post('/logout', logoutController);
authRouter.post('/logout-all', authenticate, logoutAllController);
authRouter.get('/me', authenticate, meController);
authRouter.patch(
  '/change-password',
  authenticate,
  validate(changePasswordSchema),
  changePasswordController,
);
