# AuraCare — AI-Enabled Hospital Booking System

A full-stack, security-hardened hospital appointment booking platform built with the **Pragmatic Hybrid Architecture**:
- **Frontend (`apps/client`)**: React + Vite + Tailwind CSS + Three.js Interactive 3D Clinical Core + Framer Motion.
- **Core Backend (`apps/server`)**: Node.js + Express Modular Monolith + Prisma SQL ORM (SQLite local dev / PostgreSQL Docker prod).
- **AI Concierge Service (`apps/ai-service`)**: Python + FastAPI + OpenAI **`gpt-4o-mini`** with strict **AI Governance** (Emergency Triage Circuit Breaker, Prompt Injection Defense, Verified Doctor Grounding, Admin Kill-Switch & Daily Token Budget).
- **WhatsApp Alert Engine**: Pluggable adapter supporting **Dev Simulator (`mock`)**, **Meta WhatsApp Cloud API (`meta`)**, and **Twilio WhatsApp (`twilio`)** + automated `node-cron` reminders.

## Quick Start (Local Development)

### 1. Add Your OpenAI API Key (Private, Local Only)
Open `apps/ai-service/.env` and set your key:
```env
OPENAI_API_KEY=sk-...your_real_key...
OPENAI_MODEL=gpt-4o-mini
```
*(Never commit `.env` to Git — it is already listed in `.gitignore`.)*

### 2. Run All 3 Services Locally
- **Terminal 1 — Core Backend (Port 5000)**:
  ```powershell
  cd apps/server
  npm run db:setup
  npm run dev
  ```
- **Terminal 2 — Python AI Service (Port 8000)**:
  ```powershell
  cd apps/ai-service
  .\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
  ```
- **Terminal 3 — Frontend UI (Port 5173)**:
  ```powershell
  cd apps/client
  npm run dev
  ```

Open **http://localhost:5173**!

### Seeded Local Accounts
- **Admin**: `admin@auracare.hospital` / `ChangeMe@Admin2026!` *(triggers Mandatory Admin Password Rotation Gate on first sign-in)*
- **Patient**: `patient@auracare.hospital` / `Patient@Aura2026!`

## Running Automated Tests
```powershell
# Node.js Security, RBAC, Anti-Double-Booking & AI Governance Integration Tests
cd apps/server; npm test

# Python FastAPI Governance & Auth Tests
cd apps/ai-service; .\.venv\Scripts\pytest.exe -v
```

## Production Deployment with Docker (PostgreSQL)
Once Docker Desktop or a Linux VPS with Docker is available:
```bash
OPENAI_API_KEY=sk-... docker compose up --build -d
```
The full stack (Nginx + React 3D Frontend, Node.js API, Private Python FastAPI AI Service, and PostgreSQL 16) boots on `http://localhost:8080`.
