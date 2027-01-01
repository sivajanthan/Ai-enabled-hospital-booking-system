## Summary
- Describe what this PR changes and why.

## Type of Change
- [ ] `feat`: New feature
- [ ] `fix`: Bug fix
- [ ] `security`: Security or AI governance hardening
- [ ] `chore`: Build, Docker, CI/CD, or docs

## Security & Quality Checklist
- [ ] No `.env` files, API keys, or secrets committed
- [ ] Input validated via Zod (Node.js) / Pydantic (Python)
- [ ] RBAC & ownership checks verified (no IDOR / privilege escalation)
- [ ] Automated tests pass (`npm test` in `apps/client` & `apps/server`, `pytest` in `apps/ai-service`)
