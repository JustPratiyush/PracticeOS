# 09 — Implementation Roadmap

Build incrementally. Each milestone ships usable value and can be demoed to the firm.

**Scope law:** only Phase 1–3 features below. Everything else is banned until removed from [11-on-hold.md](11-on-hold.md).

Finish Phase 1 acceptance ([01-prd.md](01-prd.md) §8) before starting Phase 2 (billing/ledger). Finish basic billing before heavy intake automation.

---

## Milestone 0 — Project scaffold (3–5 days)

**Deliverables**

- Next.js + TypeScript + Tailwind + shadcn/ui  
- Prisma + Postgres + `pgvector` extension  
- Better Auth email/password; bootstrap Partner  
- Deploy pipeline to Vercel + Neon + R2 wiring (empty bucket)  
- Sentry + `.env.example`

**Demo:** Log in as Partner.

---

## Milestone 1 — Clients & RBAC (1–2 weeks)

**Deliverables**

- Client CRUD, archive, list/search  
- Contacts  
- Invite users; roles enforced  
- Client workspace shell (empty jobs/docs tabs)

**Demo:** Manager creates 10 clients; employee cannot see them until assigned (assign comes in M2 — until then employees see none).

---

## Milestone 2 — Jobs (1–2 weeks)

**Deliverables**

- Job CRUD, assignment, state machine, history  
- Comments  
- In-app notifications on assign / review  
- My work home page

**Demo:** Full assign → in progress → review → completed → delivered on a sample client.

---

## Milestone 3 — Documents (1–2 weeks)

**Deliverables**

- Presign upload, confirm, download signed URLs  
- Versions, archive, status UI  
- Inngest ingest: text extract + searchVector (embeddings can land end of M3 or start M4)  
- Documents section on client/job pages

**Demo:** Upload PDF; status becomes READY; download works.

---

## Milestone 4 — Embeddings, Search, Document metadata (1–2 weeks)

**Deliverables**

- Chunk + embed pipeline  
- Universal search API + ⌘K UI  
- Claude metadata extraction into `extractedMeta`

**Demo:** Search finds client by PAN and document by phrase.

---

## Milestone 5 — AI Copilot (1–2 weeks)

**Deliverables**

- Conversations scoped to client (+ optional job)  
- Retrieve → prompt → Claude → citations UI  
- Token logging + `AI_ENABLED` kill switch  
- Golden-question manual pass

**Demo:** Ask a question; answer cites the uploaded PDF.

---

## Milestone 6 — Knowledge Base (1–2 weeks)

**Deliverables**

- Propose / draft with Claude  
- Review queue; publish / reject  
- Embed on publish; appear in search + RAG  
- Firm-wide SOP document flag

**Demo:** Publish article; new job’s copilot cites it.

---

## Phase 1 freeze & pilot

- Firm pilot with real (or sanitized) clients.  
- Fix only P0 bugs; gather open questions into [10-open-questions.md](10-open-questions.md).  
- Measure adoption signals from PRD §9.  
- **Then** open Phase 2.

---

## Phase 2 — Billing & ledger (in focus)

Design deeply when Phase 1 pilot sticks. Short intent only until then:

### M7 — Billing & invoicing

**Intent:** On job delivery, generate invoice (GST), PDF, email; track payments.  
**Caution:** `Invoice`, `InvoiceLine`, `Payment` tables; link `jobId` / `clientId`. Do not overload Job status for payment states.

### M8 — Ledger & monthly statements

**Intent:** Outstanding / paid / partial; monthly PDF + dispatch.  
**Caution:** Accounting correctness — get Partner sign-off on model before coding.

---

## Phase 3 — Intake (in focus)

### M9 — Email intake

**Intent:** Parse inbound email, attach to client, suggest job creation.  
**Caution:** Mailbox auth, spam, client matching ambiguity.

### M10 — WhatsApp Business API intake

**Intent:** Receive messages/attachments → client match → job draft.  
**Caution:** Meta approval, templates, 24h window, cost; treat as a mini-product. Do **after** email intake works.

---

## On hold (do not schedule)

See **[11-on-hold.md](11-on-hold.md)**:

- Multi-tenant SaaS (one tenant first)  
- Desktop time tracking  
- Government portal integrations  
- Return-filing software  
- Analytics dashboards  
- Payroll / HR  
- Client portal  

---

## Suggested sequencing

```text
Phase1 Core (clients/jobs/docs/search/AI/knowledge)
    → Phase2 Billing + Ledger
    → Phase3 Email intake → WhatsApp intake
    → (stop) everything in 11-on-hold.md stays parked
```

## Changelog

- 2026-08-07: Initial roadmap and deferred stubs.
- 2026-08-07: Billing/ledger/intake promoted to Phases 2–3; on-hold list → 11-on-hold.md.
