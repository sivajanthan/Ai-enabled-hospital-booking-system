import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../config/prisma.js';
import { authenticate, enforcePasswordUpdated, requireRole } from '../middleware/auth.js';
import { recordAuditLog } from '../services/audit.service.js';

const router = Router();

const departmentSchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().min(4).max(250),
});

router.get('/', async (_req, res, next) => {
  try {
    const departments = await prisma.department.findMany({
      orderBy: { name: 'asc' },
      include: { _count: { select: { doctors: true } } },
    });
    return res.json({ departments });
  } catch (err) {
    return next(err);
  }
});

router.post('/', authenticate, requireRole('ADMIN'), enforcePasswordUpdated, async (req, res, next) => {
  try {
    const parsed = departmentSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Valid name and description required.' });
    }
    const department = await prisma.department.create({ data: parsed.data });
    await recordAuditLog({
      actorId: req.user.id,
      actorEmail: req.user.email,
      action: 'ADMIN_DEPARTMENT_CREATED',
      targetType: 'Department',
      targetId: department.id,
      req,
    });
    return res.status(201).json({ department });
  } catch (err) {
    if (err.code === 'P2002') {
      return res.status(409).json({ error: 'DUPLICATE_DEPARTMENT', message: 'Department already exists.' });
    }
    return next(err);
  }
});

router.patch('/:id', authenticate, requireRole('ADMIN'), enforcePasswordUpdated, async (req, res, next) => {
  try {
    const parsed = departmentSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Invalid department payload.' });
    }
    const department = await prisma.department.update({
      where: { id: req.params.id },
      data: parsed.data,
    });
    await recordAuditLog({
      actorId: req.user.id,
      actorEmail: req.user.email,
      action: 'ADMIN_DEPARTMENT_UPDATED',
      targetType: 'Department',
      targetId: department.id,
      req,
    });
    return res.json({ department });
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', authenticate, requireRole('ADMIN'), enforcePasswordUpdated, async (req, res, next) => {
  try {
    const doctorCount = await prisma.doctor.count({ where: { departmentId: req.params.id } });
    if (doctorCount > 0) {
      return res.status(409).json({
        error: 'DEPARTMENT_IN_USE',
        message: 'Reassign or delete doctors in this department before removing it.',
      });
    }
    await prisma.department.delete({ where: { id: req.params.id } });
    await recordAuditLog({
      actorId: req.user.id,
      actorEmail: req.user.email,
      action: 'ADMIN_DEPARTMENT_DELETED',
      targetType: 'Department',
      targetId: req.params.id,
      req,
    });
    return res.json({ message: 'Department deleted.' });
  } catch (err) {
    return next(err);
  }
});

export default router;
