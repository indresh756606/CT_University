import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { LoginSchema } from '@ctu/contracts';
import { prisma } from '../db/prisma.js';
import { env } from '../config/env.js';
import {
  createUserSession,
  hashPassword,
  revokeUserSession,
  SESSION_COOKIE_NAME,
  verifyPassword,
} from '../services/auth.service.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { recordAudit } from '../services/audit.service.js';

export const authRouter = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many login attempts. Please try again later.',
    },
  },
});

authRouter.post('/login', loginLimiter, async (req, res) => {
  const parsed = LoginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: { code: 'VALIDATION_ERROR', message: 'Invalid email or password format' },
    });
    return;
  }

  const user = await prisma.user.findUnique({
    where: { email: parsed.data.email.toLowerCase().trim() },
    include: { school: true, department: true },
  });

  if (!user || !user.isActive || !verifyPassword(parsed.data.password, user.passwordHash)) {
    await recordAudit({
      actorName: parsed.data.email,
      actorRole: 'UNKNOWN',
      action: 'ADMIN_LOGIN_FAILED',
      entityType: 'User',
      requestId: req.requestId,
      ipAddress: req.ip,
    });
    res.status(401).json({
      error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' },
    });
    return;
  }

  const { rawToken, expiresAt } = await createUserSession(user.id, {
    userAgent: req.headers['user-agent'],
    ipAddress: req.ip,
  });

  res.cookie(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.cookieSecure,
    expires: expiresAt,
    path: '/',
  });

  await recordAudit({
    actorId: user.id,
    actorName: user.fullName,
    actorRole: user.roleCode,
    action: 'ADMIN_LOGIN_SUCCESS',
    entityType: 'User',
    entityId: user.id,
    requestId: req.requestId,
    ipAddress: req.ip,
  });

  res.json({
    user: {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      designation: user.designation,
      roleCode: user.roleCode,
      schoolId: user.schoolId,
      departmentId: user.departmentId,
      schoolName: user.school?.name ?? null,
    },
  });
});

authRouter.post('/logout', requireAuth, async (req, res) => {
  const rawToken = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  if (rawToken) {
    await revokeUserSession(rawToken);
  }
  res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });

  await recordAudit({
    actorId: req.user?.id,
    actorName: req.user?.fullName ?? 'Unknown',
    actorRole: req.user?.roleCode ?? 'UNKNOWN',
    action: 'ADMIN_LOGOUT',
    entityType: 'User',
    entityId: req.user?.id,
    requestId: req.requestId,
    ipAddress: req.ip,
  });

  res.json({ ok: true });
});

authRouter.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

authRouter.post('/change-password', requireAuth, async (req, res) => {
  const { currentPassword, newPassword } = req.body as {
    currentPassword?: string;
    newPassword?: string;
  };
  if (!currentPassword || !newPassword || newPassword.length < 8) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'New password must be at least 8 characters.',
      },
    });
    return;
  }

  const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
  if (!user || !verifyPassword(currentPassword, user.passwordHash)) {
    res.status(400).json({
      error: { code: 'INVALID_PASSWORD', message: 'Current password is incorrect.' },
    });
    return;
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash: hashPassword(newPassword) },
  });

  await recordAudit({
    actorId: user.id,
    actorName: user.fullName,
    actorRole: user.roleCode,
    action: 'ADMIN_PASSWORD_CHANGED',
    entityType: 'User',
    entityId: user.id,
    requestId: req.requestId,
    ipAddress: req.ip,
  });

  res.json({ ok: true });
});
