import { prisma } from '../config/prisma.js';
import { verifyAccessToken } from '../utils/tokens.js';

export async function authenticate(req, res, next) {
  const authHeader = req.get('authorization') || '';
  if (!authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'UNAUTHORIZED', message: 'Authentication required.' });
  }

  const token = authHeader.slice(7).trim();
  try {
    const payload = verifyAccessToken(token);
    const user = await prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user) {
      return res.status(401).json({ error: 'UNAUTHORIZED', message: 'User account not found.' });
    }
    req.user = user;
    return next();
  } catch {
    return res.status(401).json({ error: 'TOKEN_INVALID', message: 'Session expired or invalid.' });
  }
}

export async function optionalAuthenticate(req, _res, next) {
  const authHeader = req.get('authorization') || '';
  if (authHeader.startsWith('Bearer ')) {
    try {
      const payload = verifyAccessToken(authHeader.slice(7).trim());
      const user = await prisma.user.findUnique({ where: { id: payload.sub } });
      if (user) req.user = user;
    } catch {
      // Proceed as anonymous guest
    }
  }
  return next();
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'UNAUTHORIZED', message: 'Authentication required.' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        error: 'FORBIDDEN',
        message: 'You do not have permission to perform this action.',
      });
    }
    return next();
  };
}

/**
 * Security gate: blocks admin operational APIs if bootstrap mustChangePassword is still true.
 */
export function enforcePasswordUpdated(req, res, next) {
  if (req.user?.mustChangePassword) {
    return res.status(403).json({
      error: 'MUST_CHANGE_PASSWORD',
      message: 'You must update your default password before accessing admin operations.',
    });
  }
  return next();
}
