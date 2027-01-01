import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../config/prisma.js';
import { authenticate, enforcePasswordUpdated, requireRole } from '../middleware/auth.js';
import { recordAuditLog } from '../services/audit.service.js';

const router = Router();

// Every route under /api/v1/admin requires ADMIN role + completed password rotation
router.use(authenticate, requireRole('ADMIN'), enforcePasswordUpdated);

const governanceUpdateSchema = z.object({
  aiEnabled: z.boolean().optional(),
  modelName: z.enum(['gpt-4o-mini', 'gpt-4.1-mini']).optional(),
  maxTokensPerReply: z.coerce.number().int().min(100).max(800).optional(),
  dailyTokenLimit: z.coerce.number().int().min(1000).max(5000000).optional(),
  disclaimer: z.string().trim().min(10).max(300).optional(),
});

router.get('/stats', async (_req, res, next) => {
  try {
    const [totalAppointments, activeDoctors, whatsappSent, governanceFlags] = await Promise.all([
      prisma.appointment.count(),
      prisma.doctor.count({ where: { isActive: true } }),
      prisma.whatsAppNotification.count(),
      prisma.chatMessage.count({ where: { governanceFlag: { not: 'SAFE' }, role: 'user' } }),
    ]);
    return res.json({
      totalAppointments,
      activeDoctors,
      whatsappSent,
      governanceFlags,
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/governance', async (_req, res, next) => {
  try {
    let policy = await prisma.aiGovernancePolicy.findUnique({ where: { id: 'default' } });
    if (!policy) {
      policy = await prisma.aiGovernancePolicy.create({ data: { id: 'default' } });
    }

    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const [usage, flaggedMessages] = await Promise.all([
      prisma.chatMessage.aggregate({
        where: { createdAt: { gte: startOfDay } },
        _sum: { tokensUsed: true },
      }),
      prisma.chatMessage.findMany({
        where: { governanceFlag: { not: 'SAFE' }, role: 'user' },
        orderBy: { createdAt: 'desc' },
        take: 25,
      }),
    ]);

    return res.json({
      policy,
      tokensUsedToday: usage._sum.tokensUsed || 0,
      flaggedMessages,
    });
  } catch (err) {
    return next(err);
  }
});

router.patch('/governance', async (req, res, next) => {
  try {
    const parsed = governanceUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Invalid governance policy update.' });
    }

    const policy = await prisma.aiGovernancePolicy.upsert({
      where: { id: 'default' },
      update: parsed.data,
      create: { id: 'default', ...parsed.data },
    });

    await recordAuditLog({
      actorId: req.user.id,
      actorEmail: req.user.email,
      action: 'ADMIN_AI_GOVERNANCE_UPDATED',
      targetType: 'AiGovernancePolicy',
      targetId: 'default',
      req,
      metadata: parsed.data,
    });

    return res.json({ policy });
  } catch (err) {
    return next(err);
  }
});

router.get('/whatsapp-logs', async (_req, res, next) => {
  try {
    const logs = await prisma.whatsAppNotification.findMany({
      orderBy: { createdAt: 'desc' },
      take: 40,
    });
    return res.json({ logs });
  } catch (err) {
    return next(err);
  }
});

router.get('/audit-logs', async (_req, res, next) => {
  try {
    const logs = await prisma.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 60,
    });
    return res.json({ logs });
  } catch (err) {
    return next(err);
  }
});

export default router;
