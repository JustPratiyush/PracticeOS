# 05 — MVP Modules (Deep Dive)

This chapter covers Client Workspace, Job Management, Documents (product surface), and Universal Search. AI/RAG and Knowledge internals are in [06-ai-rag-knowledge.md](06-ai-rag-knowledge.md). Schema details are in [03-database.md](03-database.md).

---

## A. Client Workspace

### Why it exists

Every client’s identity, jobs, documents, timeline, and AI context must live on **one page**. Staff should never reconstruct a client from WhatsApp threads.

### Engineering problem

CRUD is easy. The hard part is making the workspace the *default navigation destination* with consistent access control and a coherent timeline.

### Recommended design

**Client list** (`/app/clients`)

- Searchable table: legal name, trade name, PAN, GSTIN, active job count, next due date.
- Pagination (25/page).
- Filter: active vs archived.

**Client detail** (`/app/clients/[clientId]`)

Single composition with tabs or anchored sections (not a dashboard of widgets):

1. **Header** — legal name, entity type, PAN/GSTIN, primary contact, archive action.  
2. **Jobs** — active first, then recent completed.  
3. **Documents** — upload + list with processing status.  
4. **Timeline** — `Activity` feed for this client.  
5. **AI** — “Ask about this client” opens copilot scoped to `clientId`.

### Data model touchpoints

`Client`, `ClientContact`, `Job`, `Document`, `Activity`, `AiConversation`.

### Key flows

```mermaid
flowchart TD
  create[ManagerCreatesClient] --> upload[UploadPriorDocs]
  upload --> job[CreateFirstJob]
  job --> assign[AssignEmployee]
  assign --> workspace[EmployeeOpensWorkspace]
```

### Pitfalls and simpler choices

| Pitfall | Choice |
|---------|--------|
| Over-modeling every Indian compliance field | Keep flexible `entityType` + `notes`; add fields when firm asks |
| Hard deletes | Soft archive via `archivedAt` |
| Duplicate PAN/GSTIN | Partial unique indexes; empty string → NULL |

### Acceptance criteria

1. Manager can create a client with PAN and see it in search.  
2. Workspace shows jobs + documents + timeline without navigating away.  
3. Employee without assignment receives 403 on client API.  
4. Archiving hides client from default list but retains data.

---

## B. Job Management

### Why it exists

Jobs are the heart of the product. A request that is not a job does not exist for the firm.

### Engineering problem

Reliable **state machine**, assignment, deadlines, and an activity trail — without becoming a full project-management suite (no Gantt, no subtask trees for MVP).

### Job state machine

```mermaid
stateDiagram-v2
  [*] --> DRAFT
  DRAFT --> ASSIGNED: assign
  ASSIGNED --> IN_PROGRESS: start
  IN_PROGRESS --> WAITING_ON_CLIENT: needInfo
  WAITING_ON_CLIENT --> IN_PROGRESS: infoReceived
  IN_PROGRESS --> IN_REVIEW: submitReview
  IN_REVIEW --> IN_PROGRESS: changesRequested
  IN_REVIEW --> COMPLETED: approve
  COMPLETED --> DELIVERED: markDelivered
  DRAFT --> CANCELLED: cancel
  ASSIGNED --> CANCELLED: cancel
  IN_PROGRESS --> CANCELLED: cancel
  WAITING_ON_CLIENT --> CANCELLED: cancel
  IN_REVIEW --> CANCELLED: cancel
```

**Rules:**

- Transition to `ASSIGNED` requires `assigneeId`.  
- Transition to `IN_PROGRESS` requires assignee (Manager may start on behalf of assignee).  
- `COMPLETED` sets `completedAt`.  
- `DELIVERED` sets `deliveredAt` (manual confirmation that deliverable left the firm — no auto-email required).  
- Every transition writes `JobStatusHistory` + `Activity`.  
- Illegal transitions return `409` with allowed next states.

### Recommended UI

- `/app/jobs` — filters: status, assignee, due (overdue), client.  
- `/app/jobs/[jobId]` — header (status controls), description, comments, linked documents, AI scoped to job+client, status history.  
- Create job modal/page from client workspace (pre-fills `clientId`).

### Job types

Store as `jobType` string. Seed suggested values in UI:

`GST_RETURN`, `ITR`, `TDS`, `AUDIT`, `INCORPORATION`, `ROC`, `OTHER`

Do not hard-enum in DB initially so the firm can add labels without migrations.

### Priority & due dates

- Priority colors in list only.  
- Overdue = `dueDate < today` AND status not in (`COMPLETED`, `DELIVERED`, `CANCELLED`).

### Comments

Simple threaded-less comments. Markdown optional; plain text fine for MVP.

### Notifications

On assign → in-app notification to assignee. On status change to `IN_REVIEW` → notify managers (all Manager/Partner users for MVP).

### Pitfalls and simpler choices

| Pitfall | Choice |
|---------|--------|
| Subtasks / checklists inside jobs | Defer; use knowledge checklists instead |
| Multi-assignee | Single `assigneeId` only |
| SLA engines | Manual due dates |
| Email notifications | In-app only |

### Acceptance criteria

1. Illegal status transition rejected.  
2. Employee sees only assigned jobs on `/app/jobs` (default filter).  
3. Status history visible and immutable.  
4. Assign creates a notification.

---

## C. Documents (product surface)

### Why it exists

Documents are the raw material of CA work. Storage without intelligence is a drive; the product must attach docs to clients/jobs and feed AI/search.

Deep pipeline: [06-ai-rag-knowledge.md](06-ai-rag-knowledge.md).

### Engineering problem

Large files, versioning, async processing, and secure downloads — without building a Dropbox clone (no nested folder trees for MVP).

### Recommended design

**Organization model (MVP):** flat list per client, optional `jobId` tag. Optional `title` edit. No nested folders.

**Upload:**

1. Client requests presigned PUT URL (or posts multipart ≤ 20MB via API; larger via presign).  
2. On confirm, create `Document` + `DocumentVersion` v1, status `PENDING`.  
3. Enqueue ingest.  
4. UI polls or uses lightweight refresh until `READY` / `FAILED`.

**Versioning:** “Replace file” creates `versionNumber + 1`, updates `currentVersionId`, re-runs pipeline. Old versions remain downloadable.

**Preview:** PDF/images inline; others download-only.

**Limits (MVP):**

| Limit | Value |
|-------|-------|
| Max file size | 50 MB |
| Allowed MIME | pdf, png, jpeg, webp, doc, docx, xls, xlsx, txt, csv |
| Concurrent processing | Worker concurrency via Inngest config |

### Pitfalls and simpler choices

| Pitfall | Choice |
|---------|--------|
| Full DMS folders/sharing ACLs | Flat + job link |
| Sync OCR in request | Always async |
| Public bucket URLs | Signed URLs, TTL 5–15 minutes |

### Acceptance criteria

1. Upload appears on client workspace with status transitions.  
2. Failed processing shows error + retry.  
3. Replacing a file increments version and keeps prior.  
4. Employee cannot upload to inaccessible clients.

---

## D. Universal Search

### Why it exists

One box that finds clients, jobs, documents, and knowledge — the antidote to “where is that file?”

### Engineering problem

Heterogeneous entities, RBAC, and acceptable latency without a dedicated search engine.

### Recommended design

**API:** `GET /api/search?q=&limit=8`  
Runs four scoped queries in parallel:

1. Clients — `searchVector` / ILIKE on name, pan, gstin  
2. Jobs — title, jobType, periodLabel, client name  
3. Documents — title + FTS on extracted text  
4. Knowledge — published articles only; title/body FTS + tags  

**Response shape:**

```json
{
  "query": "ABC",
  "results": {
    "clients": [{ "id": "...", "legalName": "...", "pan": "..." }],
    "jobs": [{ "id": "...", "title": "...", "clientId": "...", "status": "..." }],
    "documents": [{ "id": "...", "title": "...", "clientId": "..." }],
    "knowledge": [{ "id": "...", "title": "...", "tags": [] }]
  }
}
```

**UI:** Command palette (`⌘K` / `Ctrl+K`) + header search. Grouped results; Enter navigates.

**RBAC:** Employee queries include assignment filters. Knowledge published is firm-wide for all authenticated roles (employees benefit from SOPs).

### Ranking (MVP)

- Exact PAN/GSTIN match boosted.  
- Prefix match on legalName.  
- Else `ts_rank` order.  
- No ML ranking.

### Pitfalls and simpler choices

| Pitfall | Choice |
|---------|--------|
| Elasticsearch day one | Postgres FTS |
| Searching raw WhatsApp/email | Not in MVP |
| Searching every chunk as separate hit | Prefer document-level for FTS; chunks for RAG only |

### Acceptance criteria

1. Searching a PAN returns the client.  
2. Searching a document phrase returns the document after processing.  
3. Unpublished knowledge never appears.  
4. Employee search does not leak unassigned clients.

---

## E. Minimal shell UX (supporting)

Not a “dashboard product,” but staff need a home:

- `/app` — **My work**: assigned jobs (employee) or firm overdue + unassigned (manager).  
- Global nav: Clients, Jobs, Knowledge, Search.  
- Notifications bell.

Avoid KPI card grids, charts, and marketing widgets.

---

## F. Module interaction map

```mermaid
flowchart LR
  Client --> Job
  Client --> Document
  Job --> Document
  Job --> Knowledge
  Document --> Search
  Knowledge --> Search
  Client --> Copilot
  Job --> Copilot
  Document --> Copilot
  Knowledge --> Copilot
```

## Changelog

- 2026-08-07: Initial MVP module deep dives.
