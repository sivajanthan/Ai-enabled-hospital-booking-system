import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../config/prisma.js';
import { hashPassword, verifyPassword, validatePasswordStrength } from '../utils/password.js';
import {
  REFRESH_COOKIE_NAME,
  REFRESH_TOKEN_DAYS,
  clearRefreshCookie,
  generateOpaqueRefreshToken,
  hashToken,
  sanitizeUser,
  setRefreshCookie,
  signAccessToken,
} from '../utils/tokens.js';
import { authenticate } from '../middleware/auth.js';
import { authRateLimiter } from '../middleware/security.js';
import { recordAuditLog } from '../services/audit.service.js';

const router = Router();
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 15;

const registerSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(150).transform((e) => e.toLowerCase()),
  phoneWhatsapp: z.string().trim().regex(/^\+?[1-9]\d{7,15}$/, 'Valid WhatsApp number required (e.g. +94771234567)'),
  password: z.string().min(12).max(128),
});

const loginSchema = z.object({
  email: z.string().trim().email().transform((e) => e.toLowerCase()),
  password: z.string().min(1).max(128),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(12).max(128),
});

async function issueSession(user, req, res) {
  const accessToken = signAccessToken(user);
  const rawRefresh = generateOpaqueRefreshToken();
  const tokenHash = hashToken(rawRefresh);
  const expiresAt = new Date(Date.now() + REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000);

  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash,
      expiresAt,
      ipAddress: req.ip || null,
      userAgent: req.get('user-agent')?.slice(0, 200) || null,
    },
  });

  setRefreshCookie(res, rawRefresh);
  return { accessToken, user: sanitizeUser(user) };
}

router.post('/register', authRateLimiter, async (req, res, next) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: Object.values(parsed.error.flatten().fieldErrors).flat()[0] || 'Invalid input',
      });
    }

    const { fullName, email, phoneWhatsapp, password } = parsed.data;
    const strengthErrors = validatePasswordStrength(password);
    if (strengthErrors.length > 0) {
      return res.status(400).json({ error: 'WEAK_PASSWORD', message: strengthErrors[0] });
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return res.status(409).json({ error: 'EMAIL_EXISTS', message: 'An account with this email already exists.' });
    }

    const passwordHash = await hashPassword(password);
    const user = await prisma.user.create({
      data: {
        fullName,
        email,
        phoneWhatsapp,
        passwordHash,
        role: 'PATIENT', // Never allow self-registering as ADMIN
        passwordHistory: { create: { passwordHash } },
      },
    });

    await recordAuditLog({
      actorId: user.id,
      actorEmail: user.email,
      action: 'PATIENT_REGISTERED',
      targetType: 'User',
      targetId: user.id,
      req,
    });

    const session = await issueSession(user, req, res);
    return res.status(201).json(session);
  } catch (err) {
    return next(err);
  }
});

router.post('/login', authRateLimiter, async (req, res, next) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Valid email and password are required.' });
    }

    const { email, password } = parsed.data;
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return res.status(401).json({ error: 'INVALID_CREDENTIALS', message: 'Invalid email or password.' });
    }

    if (user.lockedUntil && user.lockedUntil > new Date()) {
      return res.status(423).json({
        error: 'ACCOUNT_LOCKED',
        message: 'Account temporarily locked due to multiple failed login attempts. Try again later.',
      });
    }

    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) {
      const nextAttempts = user.failedLoginAttempts + 1;
      const shouldLock = nextAttempts >= MAX_FAILED_ATTEMPTS;
      await prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: shouldLock ? 0 : nextAttempts,
          lockedUntil: shouldLock ? new Date(Date.now() + LOCKOUT_MINUTES * 60 * 1000) : null,
        },
      });
      await recordAuditLog({
        actorId: user.id,
        actorEmail: user.email,
        action: shouldLock ? 'ACCOUNT_LOCKED_BRUTE_FORCE' : 'LOGIN_FAILED',
        targetType: 'User',
        targetId: user.id,
        req,
      });
      return res.status(401).json({
        error: 'INVALID_CREDENTIALS',
        message: shouldLock
          ? 'Too many failed attempts. Account locked for 15 minutes.'
          : 'Invalid email or password.',
      });
    }

    if (user.failedLoginAttempts > 0 || user.lockedUntil) {
      await prisma.user.update({
        where: { id: user.id },
        data: { failedLoginAttempts: 0, lockedUntil: null },
      });
    }

    await recordAuditLog({
      actorId: user.id,
      actorEmail: user.email,
      action: user.role === 'ADMIN' ? 'ADMIN_LOGIN_SUCCESS' : 'PATIENT_LOGIN_SUCCESS',
      targetType: 'User',
      targetId: user.id,
      req,
    });

    const session = await issueSession(user, req, res);
    return res.json(session);
  } catch (err) {
    return next(err);
  }
});

router.post('/refresh', async (req, res, next) => {
  try {
    const rawCookie = req.cookies?.[REFRESH_COOKIE_NAME];
    if (!rawCookie) {
      return res.status(401).json({ error: 'NO_SESSION', message: 'No active session.' });
    }

    const tokenHash = hashToken(rawCookie);
    const stored = await prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!stored || stored.expiresAt < new Date()) {
      clearRefreshCookie(res);
      return res.status(401).json({ error: 'SESSION_EXPIRED', message: 'Session expired.' });
    }

    // Refresh token reuse detection (compromised cookie defense)
    if (stored.revokedAt) {
      await prisma.refreshToken.updateMany({
        where: { userId: stored.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      clearRefreshCookie(res);
      await recordAuditLog({
        actorId: stored.userId,
        actorEmail: stored.user.email,
        action: 'SECURITY_REFRESH_TOKEN_REUSE_DETECTED',
        targetType: 'User',
        targetId: stored.userId,
        req,
      });
      return res.status(401).json({
        error: 'TOKEN_REUSE_DETECTED',
        message: 'Security alert: All sessions were revoked. Please sign in again.',
      });
    }

    // Rotate refresh token atomically
    await prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date() },
    });

    const session = await issueSession(stored.user, req, res);
    return res.json(session);
  } catch (err) {
    return next(err);
  }
});

router.post('/logout', async (req, res, next) => {
  try {
    const rawCookie = req.cookies?.[REFRESH_COOKIE_NAME];
    if (rawCookie) {
      await prisma.refreshToken.updateMany({
        where: { tokenHash: hashToken(rawCookie), revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    clearRefreshCookie(res);
    return res.json({ message: 'Signed out cleanly.' });
  } catch (err) {
    return next(err);
  }
});

router.get('/me', authenticate, (req, res) => {
  return res.json({ user: sanitizeUser(req.user) });
});

/**
 * High-security password change endpoint (used by both Admin & Patients):
 * 1. Verifies current password
 * 2. Enforces 12+ char complexity rules
 * 3. Blocks reusing the last 5 passwords (PasswordHistory)
 * 4. Revokes ALL existing refresh tokens across all devices & issues fresh rotated session
 * 5. Clears mustChangePassword flag & records immutable audit log
 */
router.post('/change-password', authenticate, async (req, res, next) => {
  try {
    const parsed = changePasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: 'Current password and a strong new password (12+ chars) are required.',
      });
    }

    const { currentPassword, newPassword } = parsed.data;
    const validCurrent = await verifyPassword(currentPassword, req.user.passwordHash);
    if (!validCurrent) {
      await recordAuditLog({
        actorId: req.user.id,
        actorEmail: req.user.email,
        action: 'PASSWORD_CHANGE_FAILED_WRONG_CURRENT',
        targetType: 'User',
        targetId: req.user.id,
        req,
      });
      return res.status(400).json({
        error: 'INVALID_CURRENT_PASSWORD',
        message: 'Current password is incorrect.',
      });
    }

    const strengthErrors = validatePasswordStrength(newPassword);
    if (strengthErrors.length > 0) {
      return res.status(400).json({ error: 'WEAK_PASSWORD', message: strengthErrors[0] });
    }

    // Check against last 5 passwords
    const recentHistory = await prisma.passwordHistory.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: 'desc' },
      take: 5,
    });
    for (const entry of recentHistory) {
      if (await verifyPassword(newPassword, entry.passwordHash)) {
        return res.status(400).json({
          error: 'PASSWORD_REUSED',
          message: 'You cannot reuse any of your last 5 passwords.',
        });
      }
    }

    const newHash = await hashPassword(newPassword);

    const updatedUser = await prisma.$transaction(async (tx) => {
      // Revoke ALL existing active sessions across every device
      await tx.refreshToken.updateMany({
        where: { userId: req.user.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });

      await tx.passwordHistory.create({
        data: { userId: req.user.id, passwordHash: newHash },
      });

      return tx.user.update({
        where: { id: req.user.id },
        data: {
          passwordHash: newHash,
          mustChangePassword: false,
          passwordChangedAt: new Date(),
          failedLoginAttempts: 0,
          lockedUntil: null,
        },
      });
    });

    await recordAuditLog({
      actorId: updatedUser.id,
      actorEmail: updatedUser.email,
      action: updatedUser.role === 'ADMIN' ? 'ADMIN_PASSWORD_CHANGED' : 'USER_PASSWORD_CHANGED',
      targetType: 'User',
      targetId: updatedUser.id,
      req,
    });

    const session = await issueSession(updatedUser, req, res);
    return res.json({
      message: 'Password updated securely and all previous sessions revoked.',
      ...session,
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/logout-all', authenticate, async (req, res, next) => {
  try {
    await prisma.refreshToken.updateMany({
      where: { userId: req.user.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    await recordAuditLog({
      actorId: req.user.id,
      actorEmail: req.user.email,
      action: 'ALL_SESSIONS_REVOKED',
      targetType: 'User',
      targetId: req.user.id,
      req,
    });

    const session = await issueSession(req.user, req, res);
    return res.json({ message: 'All other devices signed out.', ...session });
  } catch (err) {
    return next(err);
  }
});

export default router;
