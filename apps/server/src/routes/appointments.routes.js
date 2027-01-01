import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../config/prisma.js';
import { authenticate, enforcePasswordUpdated, requireRole } from '../middleware/auth.js';
import { dispatchWhatsAppAlert } from '../services/whatsapp.service.js';
import { recordAuditLog } from '../services/audit.service.js';

const router = Router();

const createBookingSchema = z.object({
  doctorId: z.string().min(1),
  appointmentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD'),
  slotStart: z.string().regex(/^\d{2}:\d{2}$/, 'Slot must be HH:mm'),
  patientPhone: z.string().trim().regex(/^\+?[1-9]\d{7,15}$/, 'Valid WhatsApp number required'),
  symptomsNote: z.string().trim().max(300).optional().default(''),
});

const statusSchema = z.object({
  status: z.enum(['PENDING', 'CONFIRMED', 'CANCELLED', 'COMPLETED']),
});

function generateBookingCode() {
  return `AC-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

router.get('/', authenticate, async (req, res, next) => {
  try {
    const isAdmin = req.user.role === 'ADMIN';
    if (isAdmin && req.user.mustChangePassword) {
      return res.status(403).json({
        error: 'MUST_CHANGE_PASSWORD',
        message: 'Update default admin password first.',
      });
    }

    const where = isAdmin ? {} : { patientId: req.user.id };
    if (req.query.status) where.status = String(req.query.status);

    const appointments = await prisma.appointment.findMany({
      where,
      include: {
        patient: { select: { id: true, fullName: true, email: true } },
        doctor: { include: { department: true } },
      },
      orderBy: [{ appointmentDate: 'desc' }, { createdAt: 'desc' }],
    });

    return res.json({ appointments });
  } catch (err) {
    return next(err);
  }
});

router.post('/', authenticate, async (req, res, next) => {
  try {
    const parsed = createBookingSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: Object.values(parsed.error.flatten().fieldErrors).flat()[0] || 'Invalid booking data.',
      });
    }

    const { doctorId, appointmentDate, slotStart, patientPhone, symptomsNote } = parsed.data;
    const doctor = await prisma.doctor.findUnique({
      where: { id: doctorId },
      include: { department: true },
    });
    if (!doctor || !doctor.isActive) {
      return res.status(404).json({ error: 'DOCTOR_NOT_FOUND', message: 'Selected doctor is not available.' });
    }

    const allowedSlots = JSON.parse(doctor.availableSlotsJson);
    if (!allowedSlots.includes(slotStart)) {
      return res.status(400).json({ error: 'INVALID_SLOT', message: 'Requested time slot is not offered by this doctor.' });
    }

    // Atomic slot lock key: unique constraint prevents race-condition double booking!
    const activeSlotKey = `${doctorId}|${appointmentDate}|${slotStart}`;

    const appointment = await prisma.appointment.create({
      data: {
        bookingCode: generateBookingCode(),
        patientId: req.user.id,
        doctorId,
        appointmentDate,
        slotStart,
        activeSlotKey,
        patientPhone,
        symptomsNote,
        status: 'CONFIRMED',
      },
      include: {
        doctor: { include: { department: true } },
      },
    });

    const whatsappAlert = await dispatchWhatsAppAlert({
      appointment,
      doctorName: doctor.fullName,
      departmentName: doctor.department.name,
      eventType: 'BOOKING_CONFIRMED',
    });

    await recordAuditLog({
      actorId: req.user.id,
      actorEmail: req.user.email,
      action: 'APPOINTMENT_BOOKED',
      targetType: 'Appointment',
      targetId: appointment.id,
      req,
      metadata: { bookingCode: appointment.bookingCode, doctorId, appointmentDate, slotStart },
    });

    return res.status(201).json({ appointment, whatsappAlert });
  } catch (err) {
    if (err.code === 'P2002') {
      return res.status(409).json({
        error: 'SLOT_ALREADY_BOOKED',
        message: 'This time slot was just booked by another patient. Please pick another slot.',
      });
    }
    return next(err);
  }
});

router.patch('/:id/status', authenticate, async (req, res, next) => {
  try {
    const parsed = statusSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Invalid appointment status.' });
    }

    const existing = await prisma.appointment.findUnique({
      where: { id: req.params.id },
      include: { doctor: { include: { department: true } } },
    });
    if (!existing) {
      return res.status(404).json({ error: 'NOT_FOUND', message: 'Appointment not found.' });
    }

    const isAdmin = req.user.role === 'ADMIN';
    if (isAdmin && req.user.mustChangePassword) {
      return res.status(403).json({ error: 'MUST_CHANGE_PASSWORD', message: 'Update default admin password first.' });
    }

    // Strict IDOR protection: patients can ONLY cancel their own bookings
    if (!isAdmin) {
      if (existing.patientId !== req.user.id) {
        return res.status(403).json({ error: 'FORBIDDEN', message: 'You cannot modify another patient’s booking.' });
      }
      if (parsed.data.status !== 'CANCELLED') {
        return res.status(403).json({ error: 'FORBIDDEN', message: 'Patients can only cancel their own appointments.' });
      }
    }

    const nextStatus = parsed.data.status;
    // Release activeSlotKey when CANCELLED or COMPLETED so the slot becomes available again
    const activeSlotKey =
      nextStatus === 'PENDING' || nextStatus === 'CONFIRMED'
        ? `${existing.doctorId}|${existing.appointmentDate}|${existing.slotStart}`
        : null;

    const updated = await prisma.appointment.update({
      where: { id: existing.id },
      data: { status: nextStatus, activeSlotKey },
      include: { doctor: { include: { department: true } } },
    });

    const whatsappAlert = await dispatchWhatsAppAlert({
      appointment: updated,
      doctorName: existing.doctor.fullName,
      departmentName: existing.doctor.department.name,
      eventType: 'STATUS_UPDATED',
    });

    await recordAuditLog({
      actorId: req.user.id,
      actorEmail: req.user.email,
      action: isAdmin ? 'ADMIN_APPOINTMENT_STATUS_UPDATED' : 'PATIENT_APPOINTMENT_CANCELLED',
      targetType: 'Appointment',
      targetId: updated.id,
      req,
      metadata: { status: nextStatus },
    });

    return res.json({ appointment: updated, whatsappAlert });
  } catch (err) {
    if (err.code === 'P2002') {
      return res.status(409).json({
        error: 'SLOT_ALREADY_BOOKED',
        message: 'Cannot re-confirm: another patient has already booked that slot.',
      });
    }
    return next(err);
  }
});

router.post(
  '/:id/remind',
  authenticate,
  requireRole('ADMIN'),
  enforcePasswordUpdated,
  async (req, res, next) => {
    try {
      const appt = await prisma.appointment.findUnique({
        where: { id: req.params.id },
        include: { doctor: { include: { department: true } } },
      });
      if (!appt) {
        return res.status(404).json({ error: 'NOT_FOUND', message: 'Appointment not found.' });
      }

      const whatsappAlert = await dispatchWhatsAppAlert({
        appointment: appt,
        doctorName: appt.doctor.fullName,
        departmentName: appt.doctor.department.name,
        eventType: 'REMINDER',
      });

      await prisma.appointment.update({
        where: { id: appt.id },
        data: { reminderSent: true },
      });

      return res.json({ whatsappAlert });
    } catch (err) {
      return next(err);
    }
  }
);

export default router;
