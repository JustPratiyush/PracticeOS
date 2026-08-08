# 01 — Product Requirements Document (PRD)

## 1. Goals

### Primary goal

Ship an MVP that the family CA firm prefers over WhatsApp + drives + spreadsheets for day-to-day client work and institutional knowledge.

### Secondary goals

- Prove that AI + firm knowledge reduces partner interrupt time on routine jobs.
- Establish a data model that can grow into billing and intake without a rewrite of core entities. Multi-tenant SaaS stays on hold ([11-on-hold.md](11-on-hold.md)).

### Non-goals (on hold)

See [11-on-hold.md](11-on-hold.md). Explicitly out: desktop time agent, gov portals, return filing, analytics dashboards, payroll, HR, client portal, multi-tenant SaaS.

**In focus after core:** billing, ledger, email intake, WhatsApp intake.

## 2. Current workflow (problem analysis)

Assumed current state (validate with the firm — see [10-open-questions.md](10-open-questions.md)):

1. Client requests work via phone, WhatsApp, or email (e.g., “please file GST for July”).
2. Someone downloads attachments into a shared folder or local disk.
3. Manager assigns work verbally or in a chat group.
4. Employee hunts prior-year files and asks seniors how to handle edge cases.
5. Deliverable is emailed/WhatsApp’d; billing happens in a separate process.
6. Lessons learned stay with whoever solved the problem.

Pain signals to automate when overheard:

- “Where is that file?”
- “Who is handling this client?”
- “How did we solve this last year?”

## 3. User personas

### Partner

- Owns client relationships and quality.
- Needs portfolio visibility and confidence that juniors follow firm standards.
- Approves high-stakes knowledge and sensitive client access patterns (same permissions as Manager for MVP unless split later).

### Manager

- Creates/assigns jobs, sets deadlines, reviews work.
- Approves knowledge articles before they enter firm memory.
- Primary admin of day-to-day operations.

### Employee (Staff / Article / Junior)

- Executes assigned jobs.
- Uploads documents, uses AI copilot, proposes knowledge from completed work.
- Sees only clients/jobs they are allowed to access (assignment-based + role rules).

### Client (deferred)

- Out of MVP. Future portal for upload/status. Do not build client login now.

## 4. User journeys

### 4.1 Manager: onboard client and assign work

```mermaid
flowchart LR
  A[CreateClient] --> B[UploadPriorDocs]
  B --> C[CreateJob]
  C --> D[AssignEmployee]
  D --> E[EmployeeNotifiedInApp]
```

1. Manager creates client master (name, PAN, GSTIN, contacts, entity type).
2. Uploads prior-year documents into the client workspace.
3. Creates a job (type, period, due date, priority, notes).
4. Assigns an employee; job moves to `ASSIGNED`.
5. Employee sees job on their list and opens the client workspace.

### 4.2 Employee: execute job with AI

```mermaid
flowchart LR
  A[OpenJob] --> B[ReadClientContext]
  B --> C[AskCopilot]
  C --> D[UploadWorkingDocs]
  D --> E[MarkReadyForReview]
```

1. Employee opens job; sees client profile, prior jobs, documents, notes.
2. Asks copilot: “How should I process this GST return for this client?”
3. Copilot answers using retrieved SOPs, approved knowledge, and client docs — with citations.
4. Employee uploads working files; updates job status (`IN_PROGRESS` → `WAITING_ON_CLIENT` or `IN_REVIEW`).
5. Manager reviews and marks `COMPLETED` / `DELIVERED`.

### 4.3 Manager: capture institutional knowledge

```mermaid
flowchart LR
  A[JobCompleted] --> B[ProposeKnowledge]
  B --> C[AIDraftSummary]
  C --> D[ManagerEdits]
  D --> E[ApprovePublish]
  E --> F[EmbeddedForRetrieval]
```

1. On completion, manager (or employee) clicks **Save as Knowledge**.
2. System drafts a structured article (summary, checklist, tags, citations to source docs/job).
3. Manager edits and approves.
4. Article is embedded and becomes available to future copilot/search queries.

### 4.4 Anyone: universal search

1. User types a query (client name, PAN fragment, topic, document name).
2. Results group by type: Clients, Jobs, Documents, Knowledge.
3. Clicking opens the relevant workspace entity.

## 5. Functional requirements

### 5.1 Authentication & users

| ID | Requirement |
|----|-------------|
| FR-AUTH-01 | Users sign in with email + password (and session cookies). |
| FR-AUTH-02 | Roles: `PARTNER`, `MANAGER`, `EMPLOYEE`. |
| FR-AUTH-03 | Only Partner/Manager can invite users and change roles. |
| FR-AUTH-04 | Sessions expire; logout invalidates session. |

### 5.2 Client Workspace

| ID | Requirement |
|----|-------------|
| FR-CLI-01 | CRUD client master data (name, PAN, GSTIN, address, phones, emails, entity type, notes). |
| FR-CLI-02 | Unique constraints on PAN and GSTIN when present. |
| FR-CLI-03 | Client detail page shows profile, active/past jobs, documents, activity timeline, AI entry point. |
| FR-CLI-04 | Soft-delete or archive clients; no hard delete of clients with jobs/docs without Partner confirmation. |
| FR-CLI-05 | List/search clients with pagination. |

### 5.3 Job Management

| ID | Requirement |
|----|-------------|
| FR-JOB-01 | Create job against a client with type, title, period label, due date, priority, description. |
| FR-JOB-02 | Assign primary assignee (required before `IN_PROGRESS`). |
| FR-JOB-03 | Job state machine as defined in [05-modules-mvp.md](05-modules-mvp.md). |
| FR-JOB-04 | Filter jobs by status, assignee, due date, client. |
| FR-JOB-05 | Activity log on status changes, comments, and assignments. |
| FR-JOB-06 | Mark deliverable note / outbound message reference (manual; no auto-email send required in MVP). |

### 5.4 Documents

| ID | Requirement |
|----|-------------|
| FR-DOC-01 | Upload files to client and/or job (PDF, images, common Office types). |
| FR-DOC-02 | Store blobs in R2; metadata in Postgres. |
| FR-DOC-03 | Preview where browser-supported; download always. |
| FR-DOC-04 | Async pipeline: extract text/metadata → chunk → embed. |
| FR-DOC-05 | Show processing status: `PENDING`, `PROCESSING`, `READY`, `FAILED`. |
| FR-DOC-06 | Versioning: re-upload creates a new version; previous retained. |

### 5.5 AI Copilot

| ID | Requirement |
|----|-------------|
| FR-AI-01 | Chat UI scoped to a client and optionally a job. |
| FR-AI-02 | Answers grounded in retrieved firm context; refuse or hedge when retrieval is empty. |
| FR-AI-03 | Every answer lists citations (document chunks, knowledge articles, SOPs). |
| FR-AI-04 | Conversation history persisted per scope. |
| FR-AI-05 | Rate limits / max tokens per request to control cost. |

### 5.6 Knowledge Base

| ID | Requirement |
|----|-------------|
| FR-KB-01 | Propose knowledge from a completed job or free-form draft. |
| FR-KB-02 | States: `DRAFT` → `PENDING_REVIEW` → `PUBLISHED` / `REJECTED`. |
| FR-KB-03 | Only Manager/Partner can publish or reject. |
| FR-KB-04 | Published articles are searchable and RAG-retrievable. |
| FR-KB-05 | Edits to published articles create a new revision; prior revision retained. |

### 5.7 Universal Search

| ID | Requirement |
|----|-------------|
| FR-SEA-01 | Single search box queries clients, jobs, documents (metadata + FTS), knowledge. |
| FR-SEA-02 | Results respect RBAC (employees only see permitted clients/jobs). |
| FR-SEA-03 | Response latency target p95 &lt; 1.5s for typical firm data (&lt; 50k docs). |

### 5.8 Notifications (minimal)

| ID | Requirement |
|----|-------------|
| FR-NOT-01 | In-app notification when assigned a job or when knowledge review is requested. |
| FR-NOT-02 | No email/WhatsApp push required in MVP. |

## 6. Non-functional requirements

| ID | Requirement |
|----|-------------|
| NFR-01 | Single-tenant; Indian firm; English UI first. |
| NFR-02 | Data residency preference: choose providers that allow India/APAC or document exception. |
| NFR-03 | All client PII and financial docs encrypted in transit (TLS) and at rest (provider defaults). |
| NFR-04 | Audit log for auth, role changes, knowledge publish, client archive. |
| NFR-05 | Accessibility: usable keyboard navigation on core forms; WCAG AA stretch goal. |
| NFR-06 | Availability: best-effort for MVP; target 99% once commercial. |
| NFR-07 | Cost control: AI calls logged with token usage; kill-switch env flag. |
| NFR-08 | Observability: structured logs + error tracking (e.g. Sentry). |

## 7. In focus vs on hold

### Phase 1 — Core (build / harden now)

1. Client Workspace  
2. Job Management  
3. Document Intelligence  
4. AI Copilot (RAG)  
5. Knowledge Base (human-approved)  
6. Universal Search  

### Phase 2–3 — Same product, next

7. Billing + Ledger  
8. Email intake → WhatsApp intake  

### On hold (do not build)

Multi-tenant SaaS, desktop time tracking, government portals, return-filing software, analytics dashboards, payroll, HR, client portal — full list in [11-on-hold.md](11-on-hold.md).

## 8. Acceptance criteria (MVP release)

The firm can:

1. Maintain a client master and open a workspace that shows jobs + docs.  
2. Create, assign, and complete jobs with a visible status trail.  
3. Upload a PDF and, after processing, ask the copilot a question that cites that PDF.  
4. Publish at least one knowledge article and see it cited in a later copilot answer on a similar job.  
5. Find a client, job, document, or knowledge article via one search box.  
6. Restrict an employee so they cannot see unassigned clients’ documents (per RBAC rules).

## 9. Success metrics (qualitative → quantitative later)

| Metric | MVP signal |
|--------|------------|
| Adoption | ≥70% of active jobs tracked in-system within 4 weeks of pilot |
| Knowledge | ≥10 published articles in first month |
| Copilot usefulness | Managers rate “helpful” on ≥50% of sampled answers |
| Search | Staff report fewer “where is the file” interruptions (interview) |

## Changelog

- 2026-08-07: Initial PRD.
- 2026-08-07: Scope update — billing/ledger/intake in focus; on-hold list → 11-on-hold.md.
