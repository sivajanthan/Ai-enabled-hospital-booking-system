import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';

function formatBookingMessage(eventType, appointment, doctorName, departmentName) {
  if (eventType === 'BOOKING_CONFIRMED') {
    return [
      `✅ *AuraCare Hospital — Appointment Confirmed*`,
      `Booking Code: *${appointment.bookingCode}*`,
      `Doctor: *${doctorName}* (${departmentName})`,
      `Date & Time: *${appointment.appointmentDate}* at *${appointment.slotStart}*`,
      `Please arrive 15 minutes early. Reply CANCEL or visit the portal to reschedule.`,
    ].join('\n');
  }

  if (eventType === 'REMINDER') {
    return [
      `⏰ *AuraCare Hospital — Appointment Reminder*`,
      `Booking Code: *${appointment.bookingCode}*`,
      `Doctor: *${doctorName}* (${departmentName})`,
      `Date & Time: *${appointment.appointmentDate}* at *${appointment.slotStart}*`,
      `We look forward to seeing you soon!`,
    ].join('\n');
  }

  return [
    `ℹ️ *AuraCare Hospital — Booking Status Updated*`,
    `Booking Code: *${appointment.bookingCode}*`,
    `Doctor: *${doctorName}*`,
    `Date & Time: *${appointment.appointmentDate}* at *${appointment.slotStart}*`,
    `New Status: *${appointment.status}*`,
  ].join('\n');
}

async function sendViaMetaCloudApi(recipientPhone, messageBody) {
  if (!env.WHATSAPP_META_TOKEN || !env.WHATSAPP_META_PHONE_NUMBER_ID) {
    throw new Error('Meta WhatsApp Cloud API credentials are not configured');
  }
  const cleanPhone = recipientPhone.replace(/[^\d]/g, '');
  const res = await fetch(
    `https://graph.facebook.com/v21.0/${env.WHATSAPP_META_PHONE_NUMBER_ID}/messages`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.WHATSAPP_META_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: cleanPhone,
        type: 'text',
        text: { body: messageBody },
      }),
    }
  );
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error?.message || 'Meta WhatsApp send failed');
  return { status: 'SENT', providerMessageId: data?.messages?.[0]?.id || null };
}

async function sendViaTwilio(recipientPhone, messageBody) {
  if (!env.WHATSAPP_TWILIO_ACCOUNT_SID || !env.WHATSAPP_TWILIO_AUTH_TOKEN) {
    throw new Error('Twilio WhatsApp credentials are not configured');
  }
  const to = recipientPhone.startsWith('whatsapp:') ? recipientPhone : `whatsapp:${recipientPhone}`;
  const body = new URLSearchParams({
    From: env.WHATSAPP_TWILIO_FROM,
    To: to,
    Body: messageBody,
  });
  const basicAuth = Buffer.from(
    `${env.WHATSAPP_TWILIO_ACCOUNT_SID}:${env.WHATSAPP_TWILIO_AUTH_TOKEN}`
  ).toString('base64');

  const res = await fetch(
    `https://api.twilio.com/2010-04-01/Accounts/${env.WHATSAPP_TWILIO_ACCOUNT_SID}/Messages.json`,
    {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basicAuth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: body.toString(),
    }
  );
  const data = await res.json();
  if (!res.ok) throw new Error(data?.message || 'Twilio WhatsApp send failed');
  return { status: 'SENT', providerMessageId: data?.sid || null };
}

/**
 * Dispatches a WhatsApp alert via the configured adapter (mock | meta | twilio)
 * and persists the delivery audit record in SQL.
 */
export async function dispatchWhatsAppAlert({
  appointment,
  doctorName,
  departmentName,
  eventType,
}) {
  const messageBody = formatBookingMessage(eventType, appointment, doctorName, departmentName);
  const provider = env.WHATSAPP_MODE;
  let status = 'SIMULATED';
  let providerMessageId = `sim_${Date.now()}`;

  try {
    if (provider === 'meta') {
      const result = await sendViaMetaCloudApi(appointment.patientPhone, messageBody);
      status = result.status;
      providerMessageId = result.providerMessageId;
    } else if (provider === 'twilio') {
      const result = await sendViaTwilio(appointment.patientPhone, messageBody);
      status = result.status;
      providerMessageId = result.providerMessageId;
    }
  } catch (err) {
    console.error(`WhatsApp dispatch (${provider}) failed:`, err.message);
    status = 'FAILED';
    providerMessageId = null;
  }

  return prisma.whatsAppNotification.create({
    data: {
      appointmentId: appointment.id,
      recipientPhone: appointment.patientPhone,
      eventType,
      messageBody,
      provider,
      status,
      providerMessageId,
    },
  });
}
