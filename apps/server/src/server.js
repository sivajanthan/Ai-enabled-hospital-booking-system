import { env } from './config/env.js';
import { prisma } from './config/prisma.js';
import { createApp } from './app.js';
import { startReminderScheduler } from './jobs/reminder.job.js';

const app = createApp();
const reminderTask = startReminderScheduler();

const server = app.listen(env.PORT, () => {
  console.log(`🏥 AuraCare API Gateway running at http://localhost:${env.PORT}`);
  console.log(`   WhatsApp Mode: ${env.WHATSAPP_MODE} | AI Service: ${env.AI_SERVICE_URL}`);
});

async function shutdown(signal) {
  console.log(`Received ${signal}. Closing server cleanly...`);
  reminderTask.stop();
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
