# 07 — API Contracts (MVP)

## 1. Conventions

- Base path: `/api/*` (Next.js Route Handlers).  
- Auth: session cookie (Better Auth). Unauthenticated → `401`.  
- Forbidden → `403`. Not found → `404`. Validation → `400` with `{ error, details }`.  
- Conflict (illegal state transition) → `409`.  
- JSON request/response unless noted.  
- IDs: UUID strings.  
- Dates: ISO 8601 strings; date-only fields as `YYYY-MM-DD`.  
- List endpoints support `?cursor=` or `?page=&pageSize=` — **Decision:** offset pagination `page` (1-based) + `pageSize` (default 25, max 100) for MVP.  
- All mutating routes enforce RBAC per [04-auth-rbac.md](04-auth-rbac.md).

Validation: Zod schemas colocated with routes.

---

## 2. Auth & users

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/auth/*` | Better Auth handler (sign-in, sign-out, session) |
| GET | `/api/me` | Current user profile `{ id, email, name, role }` |
| GET | `/api/users` | List users (Manager+) |
| POST | `/api/users/invite` | `{ email, name, role }` → invite |
| PATCH | `/api/users/[userId]` | `{ role?, isActive?, name? }` Manager+ |

---

## 3. Clients

### `GET /api/clients`

Query: `q`, `archived=true|false`, `page`, `pageSize`.

Response:

```json
{
  "items": [
    {
      "id": "uuid",
      "legalName": "ABC Pvt Ltd",
      "tradeName": "ABC",
      "pan": "AAAAA0000A",
      "gstin": null,
      "activeJobCount": 2,
      "nextDueDate": "2026-08-31"
    }
  ],
  "page": 1,
  "pageSize": 25,
  "total": 100
}
```

### `POST /api/clients`

Body: master fields from [03-database.md](03-database.md). Manager+.

### `GET /api/clients/[clientId]`

Full client + contacts + recent jobs summary + document count.

### `PATCH /api/clients/[clientId]`

Partial update. Manager+.

### `POST /api/clients/[clientId]/archive`

Sets `archivedAt`. Manager+.

### `GET /api/clients/[clientId]/timeline`

Activity feed: `{ items: Activity[] }`.

---

## 4. Jobs

### `GET /api/jobs`

Query: `status`, `assigneeId`, `clientId`, `overdue=true`, `q`, `page`, `pageSize`.

Employees: server forces assignee scope unless Manager+.

### `POST /api/jobs`

```json
{
  "clientId": "uuid",
  "title": "GST Return Jul 2026",
  "jobType": "GST_RETURN",
  "periodLabel": "Jul 2026",
  "priority": "HIGH",
  "dueDate": "2026-08-20",
  "description": "string",
  "assigneeId": "uuid|null"
}
```

If `assigneeId` present, status starts as `ASSIGNED`; else `DRAFT`.

### `GET /api/jobs/[jobId]`

Job + client summary + comments + status history + linked documents.

### `PATCH /api/jobs/[jobId]`

Update mutable fields (not status). Assignment change Manager+.

### `POST /api/jobs/[jobId]/transition`

```json
{ "toStatus": "IN_REVIEW", "note": "optional" }
```

Validates state machine; writes history + activity + notifications.

### `GET|POST /api/jobs/[jobId]/comments`

List / `{ body }` create.

---

## 5. Documents

### `POST /api/documents/presign`

```json
{
  "clientId": "uuid",
  "jobId": "uuid|null",
  "filename": "BalanceSheet.pdf",
  "mimeType": "application/pdf",
  "byteSize": 12345,
  "firmWide": false
}
```

Response: `{ documentId, versionId, uploadUrl, storageKey, headers? }`.

Client uploads to R2, then calls confirm.

### `POST /api/documents/confirm`

```json
{ "documentId": "uuid", "versionId": "uuid" }
```

Verifies object exists; sets `PENDING`; enqueues ingest.

### `GET /api/documents`

Query: `clientId`, `jobId`, `page`, `pageSize`.

### `GET /api/documents/[documentId]`

Metadata + versions list + `extractedMeta`.

### `GET /api/documents/[documentId]/download`

Returns `{ url, expiresAt }` signed GET for current version (or `?versionId=`).

### `POST /api/documents/[documentId]/replace/presign`

New version presign (same confirm pattern).

### `POST /api/documents/[documentId]/retry`

Re-enqueue ingest for current version if `FAILED`.

### `POST /api/documents/[documentId]/archive`

Soft archive.

---

## 6. Search

### `GET /api/search?q=&limit=8`

Response shape in [05-modules-mvp.md](05-modules-mvp.md) § D.

Empty `q` → `400`.

---

## 7. AI Copilot

### `GET /api/ai/conversations`

Query: `clientId`, `jobId`. List current user’s conversations in scope.

### `POST /api/ai/conversations`

```json
{ "clientId": "uuid|null", "jobId": "uuid|null" }
```

Requires at least one of client/job for MVP (firm-general chat deferred — or allow firm-wide with knowledge + firmWide docs only).

**Decision:** `clientId` required; `jobId` optional.

### `GET /api/ai/conversations/[id]`

Messages + citations.

### `POST /api/ai/conversations/[id]/messages`

```json
{ "content": "How should I process this?" }
```

Response:

```json
{
  "userMessage": { "id": "...", "role": "user", "content": "..." },
  "assistantMessage": {
    "id": "...",
    "role": "assistant",
    "content": "...",
    "citations": [
      {
        "chunkId": "...",
        "sourceType": "DOCUMENT_VERSION",
        "documentId": "...",
        "title": "BalanceSheet2025.pdf",
        "excerpt": "..."
      }
    ],
    "model": "claude-...",
    "tokenUsage": { "input": 0, "output": 0 }
  }
}
```

If `AI_ENABLED=false` → `503`.

---

## 8. Knowledge

### `GET /api/knowledge`

Query: `status`, `tag`, `q`, `page`, `pageSize`.  
Employees: only `PUBLISHED` unless `mine=true` for own drafts.

### `POST /api/knowledge`

```json
{
  "title": "optional",
  "sourceJobId": "uuid|null",
  "clientId": "uuid|null",
  "notes": "free text for drafting",
  "documentIds": ["uuid"]
}
```

Creates `DRAFT`; optionally calls Claude to fill revision body.

### `GET /api/knowledge/[articleId]`

Article + current revision (+ revision list for Manager).

### `PATCH /api/knowledge/[articleId]`

Update draft fields / revision content (author or Manager).

### `POST /api/knowledge/[articleId]/submit`

`DRAFT` → `PENDING_REVIEW`; notify Managers.

### `POST /api/knowledge/[articleId]/publish`

Manager+; `PENDING_REVIEW` or Manager-edited draft → `PUBLISHED`; enqueue embed.

### `POST /api/knowledge/[articleId]/reject`

```json
{ "reason": "string" }
```

Manager+.

---

## 9. Notifications

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/notifications` | Unread first; `page` |
| POST | `/api/notifications/[id]/read` | Mark one read |
| POST | `/api/notifications/read-all` | Mark all read |

---

## 10. Inngest (internal)

Not public REST. Functions invoked by Inngest:

| Event | Function |
|-------|----------|
| `document/ingest` | Extract → metadata → chunk → embed |
| `document/retry` | Same as ingest |
| `knowledge/embed` | Chunk + embed published revision |

Handlers verify Inngest signatures.

---

## 11. Error shape

```json
{
  "error": "JOB_ILLEGAL_TRANSITION",
  "message": "Cannot move from DELIVERED to IN_PROGRESS",
  "details": { "from": "DELIVERED", "to": "IN_PROGRESS", "allowed": [] }
}
```

## Changelog

- 2026-08-07: Initial MVP API contract map.
