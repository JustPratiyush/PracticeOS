# Engineering Specification — Index

Living source of truth for the CA Firm Practice OS. Read these docs before writing code. When product or architecture decisions change, update the relevant chapter and note the change in that file’s **Changelog** section.

For a plain-language product overview (non-engineers), see [README.md](README.md).

## How to use this spec

1. Read [00-executive-summary.md](00-executive-summary.md) for vision and scope.
2. Read [11-on-hold.md](11-on-hold.md) so you know what **not** to build.
3. Read [01-prd.md](01-prd.md) for personas, journeys, and requirements.
4. Use [02-system-architecture.md](02-system-architecture.md) through [08-security-ops.md](08-security-ops.md) when implementing.
5. Build only against milestones in [09-roadmap.md](09-roadmap.md).
6. Track unresolved firm questions in [10-open-questions.md](10-open-questions.md).

Coding agents and collaborators must treat these documents as authoritative. Prefer updating a doc over inventing behavior in chat.

## Chapters

| Doc | Contents |
|-----|----------|
| [00-executive-summary.md](00-executive-summary.md) | Vision, problem, in/out of scope |
| [01-prd.md](01-prd.md) | Personas, journeys, FR/NFR, MVP vs deferred |
| [02-system-architecture.md](02-system-architecture.md) | Stack, components, deployment |
| [03-database.md](03-database.md) | MVP schema, indexes, constraints |
| [04-auth-rbac.md](04-auth-rbac.md) | Auth (Better Auth), roles, permissions |
| [05-modules-mvp.md](05-modules-mvp.md) | Client Workspace, Jobs, Documents, Search |
| [06-ai-rag-knowledge.md](06-ai-rag-knowledge.md) | RAG, document intelligence, knowledge approval |
| [07-api-contracts.md](07-api-contracts.md) | MVP API route map and shapes |
| [08-security-ops.md](08-security-ops.md) | Security, logging, testing, ops |
| [09-roadmap.md](09-roadmap.md) | Phases 1–3 milestones |
| [10-open-questions.md](10-open-questions.md) | Assumptions to validate with the firm |
| [11-on-hold.md](11-on-hold.md) | Features we will not build for now |

## Conventions

- **Decisions are locked** unless marked `OPEN` in [10-open-questions.md](10-open-questions.md).
- Prefer concrete designs over option lists. Alternatives appear only when a trade-off was explicitly rejected.
- Mermaid diagrams are normative for flows; prose clarifies edge cases.
- **On-hold features** ([11-on-hold.md](11-on-hold.md)) must not get schema/UI “for later.” Phase 2–3 (billing, ledger, email/WhatsApp) get design when that phase starts.

## Changelog conventions

Each chapter ends with a short **Changelog**. Format:

```text
- YYYY-MM-DD: Description of change.
```

Bump the date when you change requirements, schema, or API contracts. Do not rewrite history; append.

## Changelog

- 2026-08-07: Initial index and documentation set.
- 2026-08-07: Moved technical index here from `docs/README.md` (README is now the layman overview).
- 2026-08-07: Added 11-on-hold.md; billing/ledger/intake in focus.
