import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../config/prisma.js';
import { optionalAuthenticate } from '../middleware/auth.js';
import { chatRateLimiter } from '../middleware/security.js';
import { callPythonAiService, runLocalGovernanceChecks } from '../services/ai.service.js';
import { recordAuditLog } from '../services/audit.service.js';

const router = Router();

const chatSchema = z.object({
  message: z.string().trim().min(1).max(600),
  sessionId: z.string().nullable().optional(),
});

async function getOrCreatePolicy() {
  let policy = await prisma.aiGovernancePolicy.findUnique({ where: { id: 'default' } });
  if (!policy) {
    policy = await prisma.aiGovernancePolicy.create({ data: { id: 'default' } });
  }
  return policy;
}

router.get('/policy', async (_req, res, next) => {
  try {
    const policy = await getOrCreatePolicy();
    return res.json({
      aiEnabled: policy.aiEnabled,
      modelName: policy.modelName,
      disclaimer: policy.disclaimer,
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/message', chatRateLimiter, optionalAuthenticate, async (req, res, next) => {
  try {
    const parsed = chatSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: 'Message must be between 1 and 600 characters.',
      });
    }

    const { message, sessionId } = parsed.data;
    const policy = await getOrCreatePolicy();

    // 1. Check Admin AI Kill-Switch
    if (!policy.aiEnabled) {
      return res.status(503).json({
        error: 'AI_DISABLED',
        message:
          'The AI Care Concierge is currently paused by hospital governance administrators. Please book directly from our specialists list.',
      });
    }

    // 2. Check Daily Token Budget Governance
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const usage = await prisma.chatMessage.aggregate({
      where: { createdAt: { gte: startOfDay } },
      _sum: { tokensUsed: true },
    });
    if ((usage._sum.tokensUsed || 0) >= policy.dailyTokenLimit) {
      return res.status(429).json({
        error: 'AI_DAILY_BUDGET_REACHED',
        message: 'Daily hospital AI token budget reached. Please book directly from the specialists directory.',
      });
    }

    // 3. Get or create chat session
    let session = sessionId
      ? await prisma.chatSession.findUnique({ where: { id: sessionId } })
      : null;
    if (!session) {
      session = await prisma.chatSession.create({
        data: { userId: req.user?.id || null },
      });
    }

    // 4. First-layer Governance Guardrails (Emergency Triage + Prompt Injection Defense)
    const localGuard = runLocalGovernanceChecks(message);
    if (localGuard.blocked) {
      await prisma.chatMessage.createMany({
        data: [
          {
            sessionId: session.id,
            role: 'user',
            content: message,
            governanceFlag: localGuard.flag,
          },
          {
            sessionId: session.id,
            role: 'assistant',
            content: localGuard.reply,
            governanceFlag: localGuard.flag,
            model: 'governance-circuit-breaker',
          },
        ],
      });

      await recordAuditLog({
        actorId: req.user?.id || null,
        actorEmail: req.user?.email || 'guest',
        action: `AI_${localGuard.flag}`,
        targetType: 'ChatSession',
        targetId: session.id,
        req,
      });

      return res.json({
        sessionId: session.id,
        reply: localGuard.reply,
        governance: { type: localGuard.flag },
        recommendedDoctors: [],
        model: 'governance-circuit-breaker',
      });
    }

    // 5. Save user message & fetch rolling 8-message history + active doctor catalog
    await prisma.chatMessage.create({
      data: { sessionId: session.id, role: 'user', content: message, governanceFlag: 'SAFE' },
    });

    const recentMessages = await prisma.chatMessage.findMany({
      where: { sessionId: session.id },
      orderBy: { createdAt: 'desc' },
      take: 8,
    });
    const history = recentMessages
      .reverse()
      .map((m) => ({ role: m.role, content: m.content }));

    const activeDoctors = await prisma.doctor.findMany({
      where: { isActive: true },
      include: { department: true },
    });

    const doctorsCatalog = activeDoctors.map((d) => ({
      id: d.id,
      fullName: d.fullName,
      specialty: d.specialty,
      departmentName: d.department.name,
      consultationFee: d.consultationFee,
      bio: d.bio,
      availableSlots: JSON.parse(d.availableSlotsJson),
    }));

    // 6. Delegate to Python FastAPI AI Service (OpenAI gpt-4o-mini)
    const aiResponse = await callPythonAiService({
      message,
      history,
      doctorsCatalog,
      policy,
      requestId: req.requestId,
    });

    const governanceFlag = aiResponse.governance_flag || 'SAFE';
    const tokensUsed = Number(aiResponse.tokens_used || 0);

    await prisma.chatMessage.create({
      data: {
        sessionId: session.id,
        role: 'assistant',
        content: aiResponse.reply,
        governanceFlag,
        tokensUsed,
        model: aiResponse.model || policy.modelName,
      },
    });

    if (governanceFlag !== 'SAFE') {
      await recordAuditLog({
        actorId: req.user?.id || null,
        actorEmail: req.user?.email || 'guest',
        action: `AI_${governanceFlag}`,
        targetType: 'ChatSession',
        targetId: session.id,
        req,
      });
    }

    const recIds = new Set(aiResponse.recommended_doctor_ids || []);
    const recommendedDoctors = activeDoctors
      .filter((d) => recIds.has(d.id))
      .map((d) => ({
        id: d.id,
        fullName: d.fullName,
        specialty: d.specialty,
        department: d.department,
        consultationFee: d.consultationFee,
        bio: d.bio,
        experienceYears: d.experienceYears,
        rating: d.rating,
        availableSlots: JSON.parse(d.availableSlotsJson),
      }));

    return res.json({
      sessionId: session.id,
      reply: aiResponse.reply,
      governance: { type: governanceFlag },
      recommendedDoctors,
      model: aiResponse.model || policy.modelName,
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
