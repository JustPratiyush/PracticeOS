# 11 — Features on hold

This document is the **do-not-build** list. If a coding agent or discussion proposes one of these, stop and point here.

We are building software that is **good at a few things**, not a pile of half-finished products.

## Product focus (build these)

Do these well, in roughly this order:

| Phase | Focus | Why |
|-------|--------|-----|
| **1 — Core** | Clients, Jobs, Documents, Search, AI Copilot, Knowledge | The binder + firm memory. Already the prototype wedge. |
| **2 — Money** | Billing + Ledger | Closes the loop: work done → invoice → payment → outstanding. |
| **3 — Intake** | Email intake, then WhatsApp intake | Stops files dying in chat; feeds the binder automatically. |

**Tenancy rule:** implement **one tenant** (Dad’s firm) first. Multi-firm SaaS stays on hold until the product is proven inside one office.

## Explicitly on hold

| Feature | Why it’s on hold |
|---------|------------------|
| **Multi-tenant SaaS** | Packaging for selling to other firms. Not needed until one firm loves the product. Build single-tenant first. |
| **Desktop time tracking** | Different product (monitor employee computers / active windows). Hard (Mac/Windows agent, privacy). Not required for the binder. If hours are ever needed for billing, use a simple in-app timer later — not a desktop agent. |
| **Government portal integrations** | Fragile, legal/API risk, huge scope. Separate problem from practice management. |
| **Return-filing software** | Different product (replace third-party filing tools). Own PRD later if ever. |
| **Analytics dashboards** | Charts don’t fix lost files or unclear ownership. Add only after jobs/billing data is clean and used daily. |
| **Payroll** | HR/payroll SaaS — different use case entirely. |
| **HR** | People ops (leave, attendance, hiring) — different product. |
| **Client portal** | Useful someday; not in the current focus list. Internal team must live in the system first. |

## Rules for builders

1. Do **not** add schema, APIs, or UI for on-hold items “just in case.”
2. Do **not** confuse **multi-tenant** with “we might sell later” — selling later does not require building tenancy now.
3. If Dad asks for “time tracking,” clarify: **web Start/Stop on a job** (maybe later under billing) vs **desktop monitoring** (on hold forever unless explicitly demanded).
4. When scope creeps, update this file and [09-roadmap.md](09-roadmap.md) — don’t silently expand the app.

## Related docs

- Plain English overview: [README.md](README.md)
- Vision / in-scope summary: [00-executive-summary.md](00-executive-summary.md)
- Build order: [09-roadmap.md](09-roadmap.md)

## Changelog

- 2026-08-07: Created. Focus = core + billing/ledger + email/WhatsApp intake. Hold = multi-tenant, desktop time, gov portals, return filing, analytics, payroll, HR, client portal.
