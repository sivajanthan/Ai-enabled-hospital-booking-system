import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../config/prisma.js';
import { authenticate, enforcePasswordUpdated, requireRole } from '../middleware/auth.js';
import { recordAuditLog } from '../services/audit.service.js';

const router = Router();

const doctorSchema = z.object({
  departmentId: z.string().min(1),
  fullName: z.string().trim().min(3).max(100),
  specialty: z.string().trim().min(2).max(100),
  bio: z.string().trim().min(5).max(500),
  experienceYears: z.coerce.number().int().min(0).max(70).default(5),
  consultationFee: z.coerce.number().int().min(5).max(5000).default(65),
  rating: z.coerce.number().min(1).max(5).optional().default(4.9),
  availableSlots: z
    .array(z.string().regex(/^\d{2}:\d{2}$/, 'Slots must use HH:mm format'))
    .min(1)
    .default(['09:00', '09:30', '10:00', '11:00', '14:00', '15:30']),
  isActive: z.boolean().optional().default(true),
});

function formatDoctor(d) {
  let availableSlots = ['09:00', '10:00', '11:00', '14:00'];
  try {
    availableSlots = JSON.parse(d.availableSlotsJson);
  } catch {
    // Keep default slots
  }
  return {
    id: d.id,
    departmentId: d.departmentId,
    department: d.department,
    fullName: d.fullName,
    specialty: d.specialty,
    bio: d.bio,
    experienceYears: d.experienceYears,
    consultationFee: d.consultationFee,
    rating: d.rating,
    availableSlots,
    isActive: d.isActive,
  };
}

router.get('/', async (req, res, next) => {
  try {
    const { departmentId, search, includeInactive } = req.query;
    const where = {};
    if (includeInactive !== 'true') where.isActive = true;
    if (departmentId) where.departmentId = String(departmentId);

    const doctors = await prisma.doctor.findMany({
      where,
      include: { department: true },
      orderBy: { fullName: 'asc' },
    });

    const q = search ? String(search).trim().toLowerCase() : '';
    const filtered = q
      ? doctors.filter(
          (d) =>
            d.fullName.toLowerCase().includes(q) ||
            d.specialty.toLowerCase().includes(q) ||
            d.department.name.toLowerCase().includes(q) ||
            d.bio.toLowerCase().includes(q)
        )
      : doctors;

    return res.json({ doctors: filtered.map(formatDoctor) });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id/slots', async (req, res, next) => {
  try {
    const date = String(req.query.date || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({ error: 'INVALID_DATE', message: 'Date must be YYYY-MM-DD.' });
    }

    const doctor = await prisma.doctor.findUnique({ where: { id: req.params.id } });
    if (!doctor || !doctor.isActive) {
      return res.status(404).json({ error: 'DOCTOR_NOT_FOUND', message: 'Doctor not found.' });
    }

    const baseSlots = JSON.parse(doctor.availableSlotsJson);
    const booked = await prisma.appointment.findMany({
      where: {
        doctorId: doctor.id,
        appointmentDate: date,
        status: { in: ['PENDING', 'CONFIRMED'] },
      },
      select: { slotStart: true },
    });
    const bookedSet = new Set(booked.map((b) => b.slotStart));

    return res.json({
      doctorId: doctor.id,
      date,
      slots: baseSlots.map((time) => ({ time, available: !bookedSet.has(time) })),
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/', authenticate, requireRole('ADMIN'), enforcePasswordUpdated, async (req, res, next) => {
  try {
    const parsed = doctorSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: Object.values(parsed.error.flatten().fieldErrors).flat()[0] || 'Invalid doctor payload.',
      });
    }

    const { availableSlots, ...rest } = parsed.data;
    const doctor = await prisma.doctor.create({
      data: {
        ...rest,
        availableSlotsJson: JSON.stringify(availableSlots),
      },
      include: { department: true },
    });

    await recordAuditLog({
      actorId: req.user.id,
      actorEmail: req.user.email,
      action: 'ADMIN_DOCTOR_CREATED',
      targetType: 'Doctor',
      targetId: doctor.id,
      req,
    });

    return res.status(201).json({ doctor: formatDoctor(doctor) });
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id', authenticate, requireRole('ADMIN'), enforcePasswordUpdated, async (req, res, next) => {
  try {
    const parsed = doctorSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Invalid doctor update.' });
    }

    const { availableSlots, ...rest } = parsed.data;
    const data = { ...rest };
    if (availableSlots) data.availableSlotsJson = JSON.stringify(availableSlots);

    const doctor = await prisma.doctor.update({
      where: { id: req.params.id },
      data,
      include: { department: true },
    });

    await recordAuditLog({
      actorId: req.user.id,
      actorEmail: req.user.email,
      action: 'ADMIN_DOCTOR_UPDATED',
      targetType: 'Doctor',
      targetId: doctor.id,
      req,
    });

    return res.json({ doctor: formatDoctor(doctor) });
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', authenticate, requireRole('ADMIN'), enforcePasswordUpdated, async (req, res, next) => {
  try {
    await prisma.doctor.delete({ where: { id: req.params.id } });
    await recordAuditLog({
      actorId: req.user.id,
      actorEmail: req.user.email,
      action: 'ADMIN_DOCTOR_DELETED',
      targetType: 'Doctor',
      targetId: req.params.id,
      req,
    });
    return res.json({ message: 'Doctor deleted.' });
  } catch (err) {
    return next(err);
  }
});

export default router;
