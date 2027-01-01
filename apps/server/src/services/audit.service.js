import { prisma } from '../config/prisma.js';

export async function recordAuditLog({
  actorId = null,
  actorEmail = null,
  action,
  targetType = null,
  targetId = null,
  req = null,
  metadata = null,
}) {
  try {
    await prisma.auditLog.create({
      data: {
        actorId,
        actorEmail,
        action,
        targetType,
        targetId,
        ipAddress: req?.ip || req?.socket?.remoteAddress || null,
        userAgent: req?.get?.('user-agent')?.slice(0, 200) || null,
        metadataJson: metadata ? JSON.stringify(metadata) : null,
      },
    });
  } catch (err) {
    console.error('Audit log write failed:', err.message);
  }
}
