# 00 — Executive Summary

## Product name (working)

**CA Firm Practice OS** (internal). External brand TBD before commercialization.

## Vision

Build the operating system of a Chartered Accountant firm: one place where every client, job, document, and piece of institutional knowledge lives — with an AI copilot that answers from *this firm’s* SOPs and past cases, not generic internet advice.

This is not a dashboard. The dashboard is one screen. The product owns the lifecycle of client work from intake through delivery and knowledge capture.

Framing that guides every design choice: **Cursor for Chartered Accountants** — every screen should shrink the next 30 minutes of knowledge work into a few minutes.

## Problem statement

Today, a typical CA firm’s work is fragmented:

- Client identity and history live in spreadsheets, WhatsApp chats, and people’s heads.
- Documents arrive by email/WhatsApp and scatter across drives and desktops.
- Job status is tribal knowledge (“who is doing ABC Ltd’s GST?”).
- Senior partners’ problem-solving stays in their heads; juniors re-learn the same edge cases.
- Generic ChatGPT lacks client context, firm SOPs, and prior-year filings.

The firm pays for this fragmentation in wasted search time, missed deadlines, inconsistent quality, and slow onboarding.

## What we are building (product focus)

A **single-tenant** web application for one CA firm (Dad’s office first). Be excellent at a few things:

### Phase 1 — Core (binder + memory)

1. **Client Workspace** — one page of truth per client.
2. **Job Management** — every request becomes a trackable job with assignment and status.
3. **Document Intelligence** — upload, extract metadata, make content searchable and AI-retrievable.
4. **AI Copilot** — context-aware Q&A with citations over client + job + SOPs + knowledge.
5. **Knowledge Base** — capture solved cases as approved institutional knowledge (human-gated).
6. **Universal Search** — one query across clients, jobs, documents, and knowledge.

### Phase 2 — Money

7. **Billing** — invoices after work (GST-aware), send to client.
8. **Ledger** — outstanding / paid / partial; monthly statements.

### Phase 3 — Intake

9. **Email intake** — inbound mail/attachments → client + suggested job.
10. **WhatsApp intake** — after email lessons; Business API → same binder.

Initial deployment: free, in-house. Selling to other firms comes only after this focus is proven — and still as **one-tenant-per-deploy** until multi-tenant is taken off hold.

## What we are not building (on hold)

Authoritative list: **[11-on-hold.md](11-on-hold.md)**.

Includes: multi-tenant SaaS, desktop time tracking, government portals, return-filing software, analytics dashboards, payroll, HR, client portal.

## Core value proposition

| For | Value |
|-----|--------|
| Partner | Visibility into who owns what; firm knowledge compounds instead of walking out the door |
| Manager | Assign work, review quality, approve knowledge that trains the team |
| Employee | Client context + SOPs + AI guidance in one place; less hunting through chats |

**Success metric for MVP:** Staff stop asking “where is that file?” and “how did we handle this last year?” for work that lives in the system — and juniors can complete routine jobs with AI + approved knowledge with less partner interrupt time.

## Product principle

> The valuable part is not the LLM. It is the firm’s validated knowledge, retrieved into the right context at the right moment.

Knowledge is proposed, reviewed, and merged — like Git. Unapproved AI output never becomes firm memory.

## Lifecycle (MVP)

```mermaid
flowchart TD
  newClient[NewOrExistingClient]
  receiveDocs[ReceiveDocuments]
  createJob[CreateJob]
  assignEmp[AssignEmployee]
  employeeWorks[EmployeeWorks]
  aiAssists[AIAssists]
  managerReview[ManagerReviews]
  sendDeliverable[SendDeliverable]
  captureKnowledge[CaptureKnowledge]
  storeForever[StoreDocuments]

  newClient --> receiveDocs
  receiveDocs --> createJob
  createJob --> assignEmp
  assignEmp --> employeeWorks
  employeeWorks --> aiAssists
  aiAssists --> managerReview
  managerReview --> sendDeliverable
  sendDeliverable --> captureKnowledge
  captureKnowledge --> storeForever
```

Billing and ledger are **in product focus** (Phase 2), after Phase 1 core is solid. See [09-roadmap.md](09-roadmap.md).

## Commercial path

1. Prove the product inside the family firm (single tenant).
2. Only then consider packaging for other firms — multi-tenant remains **on hold** until that decision ([11-on-hold.md](11-on-hold.md)).
3. Return-filing tooling is a **different product** and stays on hold.

## Related documents

- On hold list: [11-on-hold.md](11-on-hold.md)
- Requirements: [01-prd.md](01-prd.md)
- Architecture: [02-system-architecture.md](02-system-architecture.md)
- Roadmap: [09-roadmap.md](09-roadmap.md)

## Changelog

- 2026-08-07: Initial executive summary.
- 2026-08-07: Scope update — focus includes billing/ledger + email/WhatsApp; on-hold list moved to 11-on-hold.md.
