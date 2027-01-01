import express from 'express';
import cookieParser from 'cookie-parser';
import {
  corsMiddleware,
  csrfHeaderGuard,
  globalRateLimiter,
  helmetMiddleware,
  requestIdMiddleware,
} from './middleware/security.js';
import authRoutes from './routes/auth.routes.js';
import departmentsRoutes from './routes/departments.routes.js';
import doctorsRoutes from './routes/doctors.routes.js';
import appointmentsRoutes from './routes/appointments.routes.js';
import chatRoutes from './routes/chat.routes.js';
import adminRoutes from './routes/admin.routes.js';
import { prisma } from './config/prisma.js';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.use(requestIdMiddleware);
  app.use(helmetMiddleware);
  app.use(corsMiddleware);
  app.use(globalRateLimiter);
  app.use(cookieParser());
  app.use(express.json({ limit: '100kb' }));
  app.use(csrfHeaderGuard);

  // Healthcheck endpoint for Docker & cloud orchestrators
  app.get('/health', async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      return res.json({ status: 'ok', service: 'auracare-server', database: 'connected' });
    } catch {
      return res.status(503).json({ status: 'degraded', database: 'disconnected' });
    }
  });

  // API v1 Modular Monolith Routes
  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/departments', departmentsRoutes);
  app.use('/api/v1/doctors', doctorsRoutes);
  app.use('/api/v1/appointments', appointmentsRoutes);
  app.use('/api/v1/chat', chatRoutes);
  app.use('/api/v1/admin', adminRoutes);

  // 404 handler
  app.use((_req, res) => {
    res.status(404).json({ error: 'NOT_FOUND', message: 'Endpoint not found.' });
  });

  // Global safe error handler (never leaks stack traces to clients)
  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    console.error('Unhandled server error:', err.message);
    if (err.message === 'Blocked by CORS policy') {
      return res.status(403).json({ error: 'CORS_BLOCKED', message: err.message });
    }
    return res.status(500).json({
      error: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected error occurred. Please try again.',
    });
  });

  return app;
}
