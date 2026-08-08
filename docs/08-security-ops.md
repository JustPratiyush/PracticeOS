# 08 — Security, Logging, Testing & Operations

## 1. Security

### 1.1 Threat model (MVP)

| Threat | Mitigation |
|--------|------------|
| Stolen session cookie | HTTP-only, Secure, SameSite; HTTPS only in prod |
| IDOR on clients/docs | RBAC + query scoping on every route |
| Public file leakage | Private R2 bucket; short-lived signed URLs |
| Prompt injection via documents | Treat docs as untrusted text; system prompt instructs to ignore instructions inside documents that attempt to override policy; never execute tool calls from doc text in MVP |
| Knowledge poisoning | Human publish gate |
| Brute-force login | Rate limit auth routes |
| Dependency compromise | Lockfile; `npm audit` in CI |
| Secrets in repo | `.env*` gitignored; CI secrets store |

### 1.2 Data handling

- TLS everywhere in production.  
- Encrypt at rest via Neon/R2 defaults.  
- Minimize PII in logs (no full PAN/document bodies in application logs).  
- AI provider: send only retrieval windows + needed metadata.  
- Backup: enable Neon PITR / automated backups; document restore drill once before pilot.

### 1.3 Markdown / XSS

Knowledge and AI markdown rendered with a sanitizing pipeline (e.g. `rehype-sanitize`). No raw `dangerouslySetInnerHTML` without sanitize.

### 1.4 CORS

Same-origin app; no wide-open CORS for MVP APIs.

## 2. Logging & monitoring

| Signal | Tool |
|--------|------|
| Exceptions | Sentry (browser + server) |
| Structured logs | `console` JSON in server handlers → Vercel logs |
| AI usage | Persist `tokenUsage` on `AiMessage`; weekly cost review |
| Inngest failures | Inngest dashboard + Sentry from workers |

Log fields: `requestId`, `userId`, `route`, `durationMs`, `errorCode`. Never log passwords, cookies, or signed URL query strings.

## 3. Testing strategy

| Layer | Scope |
|-------|--------|
| Unit | Job state machine transitions; chunking; permission helpers |
| Integration | API routes with test DB (Prisma); search RBAC |
| Smoke | Manual checklist per milestone (see roadmap) |
| AI | Golden questions manual eval ([06](06-ai-rag-knowledge.md) §9) |

No E2E framework required for MVP; add Playwright when UI stabilizes.

**Minimum CI:** typecheck + unit tests + `prisma validate`.

## 4. Coding standards (for implementers)

- TypeScript strict mode.  
- Zod at boundaries.  
- No business logic in React components.  
- Prefer server components for read pages; client components for interactive widgets.  
- Error types: `UnauthorizedError`, `ForbiddenError`, `NotFoundError`, `ConflictError`, `ValidationError`.  
- Feature flags via env (`AI_ENABLED`) only for MVP.

## 5. Error handling UX

- API errors mapped to toasts.  
- Document `FAILED` shows retry.  
- AI failures show non-blocking error; prior messages remain.

## 6. Operations runbook (MVP)

### Deploy

1. Merge to `main`.  
2. CI: install, typecheck, test, `prisma migrate deploy`.  
3. Vercel promote.  
4. Verify `/api/me` health and Inngest sync.

### Rollback

- Vercel instant rollback.  
- DB migrations must be forward-fixable; avoid destructive migrations in pilot.

### Kill switches

- `AI_ENABLED=false` — disables chat and AI drafting; CRUD continues.  
- Pause Inngest functions if ingest storms.

### Incident priorities

1. Data leak / auth break — take app offline, rotate secrets.  
2. R2 misconfig — revoke public access.  
3. AI cost spike — disable AI, inspect loops.  
4. Ingest backlog — scale concurrency carefully; pause uploads messaging.

## 7. Compliance posture (honest MVP)

Not a certified ISO/SOC product at launch. For the family firm: access control, audit activities, encryption in transit/rest, and backup. Before selling to other firms, revisit DPA, audit logs export, and tenancy isolation ([09-roadmap.md](09-roadmap.md)).

## Changelog

- 2026-08-07: Initial security & ops chapter.
