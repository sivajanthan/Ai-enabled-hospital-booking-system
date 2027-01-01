# ADR 001: Pragmatic Hybrid Architecture (Modular Monolith + Python AI Service)

## Status
Accepted

## Context
AuraCare is an AI-enabled hospital appointment booking system requiring:
- High-trust, responsive 3D-enhanced web UI for patients and hospital administrators.
- Strict ACID transactions to guarantee zero double-booking on doctor time slots.
- Enterprise security (RBAC, forced admin password rotation, brute-force protection, audit logs).
- OpenAI `gpt-4o-mini` medical triage assistant with strict AI Governance guardrails.
- Automated WhatsApp booking confirmations and appointment reminders.

## Decision
We adopt a **Pragmatic Hybrid Architecture**:
1. **Frontend (`apps/client`)**: React + Vite + Tailwind CSS + Three.js (React Three Fiber) + Framer Motion.
2. **Core Backend (`apps/server`)**: Node.js + Express structured as a **Modular Monolith** (`auth`, `departments`, `doctors`, `appointments`, `chat`, `whatsapp`, `governance`, `audit`) backed by Prisma ORM (SQLite for zero-config local dev; PostgreSQL in Docker/production).
3. **AI Microservice (`apps/ai-service`)**: Python + FastAPI + OpenAI SDK (`gpt-4o-mini`) isolated on an internal API boundary (`X-Internal-API-Key`), enforcing emergency triage circuit breakers, prompt-injection filters, and token governance.

## Consequences
- **Positive**: Fast development, strong SQL data consistency, clean separation of Python AI from JS web APIs, simple single-command Docker Compose deployment.
- **Security**: Browser never talks to OpenAI, Python AI service, or WhatsApp directly; all requests pass through the hardened Express gateway.
