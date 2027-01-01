import crypto from 'node:crypto';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

export function requestIdMiddleware(req, res, next) {
  req.requestId = req.get('x-request-id') || crypto.randomUUID();
  res.setHeader('X-Request-ID', req.requestId);
  next();
}

export const helmetMiddleware = helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      objectSrc: ["'none'"],
      frameAncestors: ["'none'"],
    },
  },
  crossOriginEmbedderPolicy: false,
});

export const corsMiddleware = cors({
  origin: (origin, callback) => {
    const allowed = env.CLIENT_ORIGIN.split(',').map((s) => s.trim());
    // Allow same-origin/non-browser tools (curl/Supertest) or listed origins
    if (!origin || allowed.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error('Blocked by CORS policy'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'X-Request-ID'],
});

/**
 * Lightweight SPA CSRF defense for state-changing requests:
 * Requires custom header X-Requested-With on POST/PATCH/PUT/DELETE from browsers.
 */
export function csrfHeaderGuard(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  if (env.NODE_ENV === 'test') return next();
  const origin = req.get('origin');
  const requestedWith = req.get('x-requested-with');
  if (origin && requestedWith !== 'AuraCare-SPA') {
    return res.status(403).json({
      error: 'CSRF_GUARD_BLOCKED',
      message: 'Missing required security header.',
    });
  }
  return next();
}

export const globalRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.NODE_ENV === 'test' ? 10000 : 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'RATE_LIMITED', message: 'Too many requests. Please slow down.' },
});

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.NODE_ENV === 'test' ? 1000 : 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'AUTH_RATE_LIMITED',
    message: 'Too many authentication attempts. Please wait 15 minutes.',
  },
});

export const chatRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: env.NODE_ENV === 'test' ? 1000 : 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'CHAT_RATE_LIMITED',
    message: 'AI Concierge rate limit exceeded. Please wait a minute before sending more messages.',
  },
});
