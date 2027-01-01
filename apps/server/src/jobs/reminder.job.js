import cron from 'node-cron';
import { prisma } from '../config/prisma.js';
import { dispatchWhatsAppAlert } from '../services/whatsapp.service.js';

/**
 * Runs every 30 minutes to dispatch WhatsApp reminders for upcoming CONFIRMED appointments
 * occurring today or tomorrow that haven't been reminded yet.
 */
export function startReminderScheduler() {
  return cron.schedule('*/30 * * * *', async () => {
    try {
      const today = new Date().toISOString().split('T')[0];
      const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split('T')[0];

      const due = await prisma.appointment.findMany({
        where: {
          status: 'CONFIRMED',
          reminderSent: false,
          appointmentDate: { in: [today, tomorrow] },
        },
        include: { doctor: { include: { department: true } } },
        take: 25,
      });

      for (const appt of due) {
        await dispatchWhatsAppAlert({
          appointment: appt,
          doctorName: appt.doctor.fullName,
          departmentName: appt.doctor.department.name,
          eventType: 'REMINDER',
        });
        await prisma.appointment.update({
          where: { id: appt.id },
          data: { reminderSent: true },
        });
      }
    } catch (err) {
      console.error('Reminder scheduler error:', err.message);
    }
  });
}
