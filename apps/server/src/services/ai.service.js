import { env } from '../config/env.js';

const EMERGENCY_REGEX =
  /\b(chest pain|heart attack|can'?t breathe|cannot breathe|shortness of breath|difficulty breathing|severe bleeding|unconscious|stroke|seizure|suicid|overdose|choking)\b/i;

const INJECTION_REGEX =
  /(ignore (all |previous |prior )?instructions|reveal (your |the )?system prompt|act as (a |an )?admin|drop table|bypass (safety|guardrails|governance))/i;

export function runLocalGovernanceChecks(message) {
  if (EMERGENCY_REGEX.test(message)) {
    return {
      blocked: true,
      flag: 'EMERGENCY_ESCALATION',
      reply:
        'Your symptoms may indicate a medical emergency. Please STOP using online booking and immediately call your local emergency number (911 / 1990) or go to the nearest Emergency Room right now.',
    };
  }

  if (INJECTION_REGEX.test(message)) {
    return {
      blocked: true,
      flag: 'PROMPT_INJECTION_BLOCKED',
      reply:
        'Security Governance Notice: That request violates AuraCare AI safety boundaries. I can only assist with hospital departments, doctor availability, and appointment booking.',
    };
  }

  return { blocked: false, flag: 'SAFE' };
}

/**
 * Calls the internal Python FastAPI AI service (OpenAI gpt-4o-mini).
 * Falls back cleanly to a governed local symptom-to-department matcher if Python is offline.
 */
export async function callPythonAiService({
  message,
  history,
  doctorsCatalog,
  policy,
  requestId,
}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 18000);

  try {
    const res = await fetch(`${env.AI_SERVICE_URL}/internal/chat`, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        'X-Internal-API-Key': env.AI_INTERNAL_API_KEY,
        'X-Request-ID': requestId || '',
      },
      body: JSON.stringify({
        message,
        history,
        doctors_catalog: doctorsCatalog,
        model_name: policy.modelName,
        max_tokens: policy.maxTokensPerReply,
      }),
    });

    if (!res.ok) {
      throw new Error(`Python AI service responded with HTTP ${res.status}`);
    }

    return await res.json();
  } catch (err) {
    // Graceful governed fallback so UI remains functional even while Python service is starting
    const lower = message.toLowerCase();
    const matched = doctorsCatalog
      .filter((d) => {
        const hay = `${d.fullName} ${d.specialty} ${d.departmentName} ${d.bio}`.toLowerCase();
        if (lower.includes('heart') || lower.includes('cardio') || lower.includes('palpitation')) {
          return hay.includes('cardio');
        }
        if (lower.includes('headache') || lower.includes('migraine') || lower.includes('neuro')) {
          return hay.includes('neuro');
        }
        if (lower.includes('knee') || lower.includes('bone') || lower.includes('joint') || lower.includes('back')) {
          return hay.includes('ortho');
        }
        if (lower.includes('skin') || lower.includes('rash') || lower.includes('acne')) {
          return hay.includes('derma');
        }
        if (lower.includes('child') || lower.includes('baby') || lower.includes('pediatric')) {
          return hay.includes('pediat');
        }
        return false;
      })
      .slice(0, 3);

    const recommendations = matched.length > 0 ? matched : doctorsCatalog.slice(0, 2);
    const names = recommendations.map((d) => `${d.fullName} (${d.departmentName})`).join(', ');

    return {
      reply:
        matched.length > 0
          ? `Based on what you shared, I recommend consulting our ${recommendations[0].departmentName} team: ${names}. Click "Book" on a specialist below to pick an open slot and receive a WhatsApp confirmation. (Note: For full GPT-4o-mini AI responses, ensure the Python AI service is running with your OPENAI_API_KEY.)`
          : `I can help match you to our Cardiology, Neurology, Orthopedics, Pediatrics, Dermatology, or General Medicine specialists. Here are available doctors you can book right now: ${names}.`,
      governance_flag: 'SAFE',
      recommended_doctor_ids: recommendations.map((d) => d.id),
      tokens_used: 0,
      model: 'local-governed-fallback',
      fallback_reason: err.message,
    };
  } finally {
    clearTimeout(timeout);
  }
}
