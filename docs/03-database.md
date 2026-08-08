# 03 — Database Design (MVP)

## 1. Principles

- PostgreSQL is the system of record.
- UUIDs (`uuid` / `@default(uuid())`) for all primary keys.
- Soft archive via `archivedAt` where irreversible delete would destroy history.
- All timestamps `timestamptz`, stored in UTC.
- `pgvector` for embeddings; store `embeddingModel` alongside vectors for re-embed migrations.
- No `organizationId` in MVP (single-tenant).

## 2. ER overview

```mermaid
erDiagram
  User ||--o{ Job : assigned
  User ||--o{ Activity : performs
  Client ||--o{ Job : has
  Client ||--o{ Document : owns
  Job ||--o{ Document : attaches
  Job ||--o{ Comment : has
  Job ||--o{ KnowledgeArticle : sources
  Document ||--o{ DocumentVersion : versions
  DocumentVersion ||--o{ DocumentChunk : chunks
  KnowledgeArticle ||--o{ KnowledgeRevision : revisions
  KnowledgeRevision ||--o{ DocumentChunk : embeddedAs
  User ||--o{ AiConversation : owns
  AiConversation ||--o{ AiMessage : contains
  Client ||--o{ AiConversation : scoped
  Job ||--o{ AiConversation : scoped
  User ||--o{ Notification : receives
```

## 3. Enums

```prisma
enum Role {
  PARTNER
  MANAGER
  EMPLOYEE
}

enum JobStatus {
  DRAFT
  ASSIGNED
  IN_PROGRESS
  WAITING_ON_CLIENT
  IN_REVIEW
  COMPLETED
  DELIVERED
  CANCELLED
}

enum JobPriority {
  LOW
  MEDIUM
  HIGH
  URGENT
}

enum DocumentStatus {
  PENDING
  PROCESSING
  READY
  FAILED
}

enum KnowledgeStatus {
  DRAFT
  PENDING_REVIEW
  PUBLISHED
  REJECTED
}

enum ActivityType {
  CLIENT_CREATED
  CLIENT_UPDATED
  JOB_CREATED
  JOB_ASSIGNED
  JOB_STATUS_CHANGED
  COMMENT_ADDED
  DOCUMENT_UPLOADED
  KNOWLEDGE_PROPOSED
  KNOWLEDGE_PUBLISHED
  KNOWLEDGE_REJECTED
  USER_INVITED
  ROLE_CHANGED
}

enum NotificationType {
  JOB_ASSIGNED
  JOB_STATUS_CHANGED
  KNOWLEDGE_REVIEW_REQUESTED
  KNOWLEDGE_REVIEWED
}
```

## 4. Tables

### 4.1 User

Firm staff. Auth tables from Better Auth may coexist (`session`, `account`, etc.). This `User` row is the app profile linked by Better Auth user id (same UUID).

| Column | Type | Notes |
|--------|------|-------|
| id | uuid PK | Same as auth user id |
| email | text UNIQUE NOT NULL | |
| name | text NOT NULL | |
| role | Role NOT NULL DEFAULT EMPLOYEE | |
| isActive | boolean NOT NULL DEFAULT true | |
| createdAt | timestamptz | |
| updatedAt | timestamptz | |

Indexes: `(email)`, `(role)`, `(isActive)`.

### 4.2 Client

| Column | Type | Notes |
|--------|------|-------|
| id | uuid PK | |
| legalName | text NOT NULL | |
| tradeName | text NULL | |
| pan | text NULL | Unique when not null |
| gstin | text NULL | Unique when not null |
| entityType | text NULL | e.g. Pvt Ltd, LLP, Individual |
| addressLine1 | text NULL | |
| addressLine2 | text NULL | |
| city | text NULL | |
| state | text NULL | |
| pincode | text NULL | |
| primaryEmail | text NULL | |
| primaryPhone | text NULL | |
| notes | text NULL | Freeform |
| archivedAt | timestamptz NULL | |
| createdById | uuid FK → User | |
| createdAt | timestamptz | |
| updatedAt | timestamptz | |
| searchVector | tsvector | Maintained via trigger or app write |

Constraints:

- `UNIQUE (pan)` WHERE pan IS NOT NULL  
- `UNIQUE (gstin)` WHERE gstin IS NOT NULL  

Indexes: GIN `(searchVector)`, `(legalName)`, `(archivedAt)`.

### 4.3 ClientContact (optional multi-contact)

| Column | Type | Notes |
|--------|------|-------|
| id | uuid PK | |
| clientId | uuid FK → Client ON DELETE CASCADE | |
| name | text NOT NULL | |
| email | text NULL | |
| phone | text NULL | |
| roleLabel | text NULL | e.g. CFO, Owner |
| isPrimary | boolean DEFAULT false | |
| createdAt | timestamptz | |

Index: `(clientId)`.

### 4.4 Job

| Column | Type | Notes |
|--------|------|-------|
| id | uuid PK | |
| clientId | uuid FK → Client | |
| title | text NOT NULL | |
| jobType | text NOT NULL | e.g. GST_RETURN, ITR, AUDIT — free text + conventions |
| periodLabel | text NULL | e.g. FY 2025-26, Jul 2026 |
| status | JobStatus NOT NULL DEFAULT DRAFT | |
| priority | JobPriority NOT NULL DEFAULT MEDIUM | |
| dueDate | date NULL | |
| description | text NULL | |
| assigneeId | uuid FK → User NULL | |
| createdById | uuid FK → User | |
| completedAt | timestamptz NULL | |
| deliveredAt | timestamptz NULL | |
| archivedAt | timestamptz NULL | |
| createdAt | timestamptz | |
| updatedAt | timestamptz | |
| searchVector | tsvector | |

Indexes: `(clientId)`, `(assigneeId)`, `(status)`, `(dueDate)`, GIN `(searchVector)`.

### 4.5 JobStatusHistory

| Column | Type | Notes |
|--------|------|-------|
| id | uuid PK | |
| jobId | uuid FK → Job ON DELETE CASCADE | |
| fromStatus | JobStatus NULL | |
| toStatus | JobStatus NOT NULL | |
| changedById | uuid FK → User | |
| note | text NULL | |
| createdAt | timestamptz | |

Index: `(jobId, createdAt)`.

### 4.6 Comment

| Column | Type | Notes |
|--------|------|-------|
| id | uuid PK | |
| jobId | uuid FK → Job ON DELETE CASCADE | |
| authorId | uuid FK → User | |
| body | text NOT NULL | |
| createdAt | timestamptz | |
| updatedAt | timestamptz | |

### 4.7 Document

Logical document (identity). Bytes live in versions.

| Column | Type | Notes |
|--------|------|-------|
| id | uuid PK | |
| clientId | uuid FK → Client | |
| jobId | uuid FK → Job NULL | Optional job linkage |
| title | text NOT NULL | Default from filename |
| status | DocumentStatus NOT NULL DEFAULT PENDING | Status of latest version pipeline |
| currentVersionId | uuid NULL FK → DocumentVersion | |
| archivedAt | timestamptz NULL | |
| uploadedById | uuid FK → User | |
| createdAt | timestamptz | |
| updatedAt | timestamptz | |
| searchVector | tsvector | From latest extracted text + title |

Indexes: `(clientId)`, `(jobId)`, `(status)`, GIN `(searchVector)`.

### 4.8 DocumentVersion

| Column | Type | Notes |
|--------|------|-------|
| id | uuid PK | |
| documentId | uuid FK → Document ON DELETE CASCADE | |
| versionNumber | int NOT NULL | Monotonic per document |
| storageKey | text NOT NULL | R2 object key |
| mimeType | text NOT NULL | |
| byteSize | bigint NOT NULL | |
| checksumSha256 | text NULL | |
| originalFilename | text NOT NULL | |
| extractedText | text NULL | Truncate/store full text carefully; large texts OK in PG for MVP |
| extractedMeta | jsonb NULL | AI/heuristic metadata |
| processingError | text NULL | |
| createdById | uuid FK → User | |
| createdAt | timestamptz | |

Constraint: `UNIQUE (documentId, versionNumber)`.

### 4.9 DocumentChunk

Used for RAG over documents **and** published knowledge (polymorphic source).

| Column | Type | Notes |
|--------|------|-------|
| id | uuid PK | |
| sourceType | text NOT NULL | `DOCUMENT_VERSION` \| `KNOWLEDGE_REVISION` |
| documentVersionId | uuid NULL FK → DocumentVersion | |
| knowledgeRevisionId | uuid NULL FK → KnowledgeRevision | |
| clientId | uuid NULL | Denormalized for filter |
| jobId | uuid NULL | Denormalized for filter |
| chunkIndex | int NOT NULL | |
| content | text NOT NULL | |
| tokenCount | int NULL | |
| embedding | vector(1536) | Dimension matches embedding model |
| embeddingModel | text NOT NULL | e.g. text-embedding-3-small |
| metadata | jsonb NULL | page, heading, tags |
| createdAt | timestamptz | |

Constraints: exactly one of `documentVersionId` / `knowledgeRevisionId` set (CHECK).

Indexes:

- `(clientId)`, `(jobId)`, `(sourceType)`  
- Vector index on `embedding` (HNSW or IVFFlat once volume warrants)  
- Optional FTS on `content`

### 4.10 KnowledgeArticle

| Column | Type | Notes |
|--------|------|-------|
| id | uuid PK | |
| title | text NOT NULL | |
| status | KnowledgeStatus NOT NULL DEFAULT DRAFT | |
| sourceJobId | uuid NULL FK → Job | |
| clientId | uuid NULL FK → Client | Optional scoping hint |
| tags | text[] NOT NULL DEFAULT '{}' | |
| createdById | uuid FK → User | |
| reviewedById | uuid NULL FK → User | |
| reviewedAt | timestamptz NULL | |
| publishedAt | timestamptz NULL | |
| currentRevisionId | uuid NULL FK → KnowledgeRevision | |
| createdAt | timestamptz | |
| updatedAt | timestamptz | |
| searchVector | tsvector | |

Indexes: `(status)`, GIN `(tags)`, GIN `(searchVector)`.

### 4.11 KnowledgeRevision

| Column | Type | Notes |
|--------|------|-------|
| id | uuid PK | |
| articleId | uuid FK → KnowledgeArticle ON DELETE CASCADE | |
| revisionNumber | int NOT NULL | |
| summary | text NOT NULL | |
| bodyMarkdown | text NOT NULL | Checklist + prose |
| checklist | jsonb NULL | Structured steps |
| citations | jsonb NULL | References to docs/jobs |
| createdById | uuid FK → User | |
| createdAt | timestamptz | |

Constraint: `UNIQUE (articleId, revisionNumber)`.

### 4.12 AiConversation

| Column | Type | Notes |
|--------|------|-------|
| id | uuid PK | |
| userId | uuid FK → User | |
| clientId | uuid NULL FK → Client | |
| jobId | uuid NULL FK → Job | |
| title | text NULL | Auto from first message |
| createdAt | timestamptz | |
| updatedAt | timestamptz | |

### 4.13 AiMessage

| Column | Type | Notes |
|--------|------|-------|
| id | uuid PK | |
| conversationId | uuid FK → AiConversation ON DELETE CASCADE | |
| role | text NOT NULL | `user` \| `assistant` \| `system` |
| content | text NOT NULL | |
| citations | jsonb NULL | Assistant only |
| tokenUsage | jsonb NULL | prompt/completion totals |
| model | text NULL | |
| createdAt | timestamptz | |

### 4.14 Activity

Append-only audit/timeline.

| Column | Type | Notes |
|--------|------|-------|
| id | uuid PK | |
| type | ActivityType NOT NULL | |
| actorId | uuid NULL FK → User | |
| clientId | uuid NULL FK → Client | |
| jobId | uuid NULL FK → Job | |
| metadata | jsonb NOT NULL DEFAULT '{}' | |
| createdAt | timestamptz | |

Indexes: `(clientId, createdAt DESC)`, `(jobId, createdAt DESC)`.

### 4.15 Notification

| Column | Type | Notes |
|--------|------|-------|
| id | uuid PK | |
| userId | uuid FK → User ON DELETE CASCADE | |
| type | NotificationType NOT NULL | |
| title | text NOT NULL | |
| body | text NULL | |
| href | text NULL | Deep link path |
| readAt | timestamptz NULL | |
| metadata | jsonb NOT NULL DEFAULT '{}' | |
| createdAt | timestamptz | |

Index: `(userId, readAt, createdAt DESC)`.

### 4.16 Better Auth tables

Implement per Better Auth Prisma schema (user/session/account/verification). Map `user.id` → `User.id`. Do not duplicate password hashes in the app `User` table.

## 5. Access control data rules

Employees may only query:

- Jobs where `assigneeId = self` OR they authored a comment (optional; default = assignee only), **or**
- Clients that have at least one job assigned to self (recommended MVP rule).

Partners/Managers: full firm access.

Enforce in services, not only UI. See [04-auth-rbac.md](04-auth-rbac.md).

## 6. Search vectors

Maintain `searchVector` for Client, Job, Document, KnowledgeArticle using weighted `to_tsvector('english', ...)`.

Document FTS includes title + extracted text (truncated to a sane limit if needed, e.g. first 500k chars).

Universal search = parallel queries UNION’d in the API layer (see [05-modules-mvp.md](05-modules-mvp.md)).

## 7. Prisma sketch (illustrative)

```prisma
model Client {
  id           String    @id @default(uuid())
  legalName    String
  tradeName    String?
  pan          String?   @unique
  gstin        String?   @unique
  entityType   String?
  // ... address fields ...
  notes        String?
  archivedAt   DateTime?
  createdById  String
  createdAt    DateTime  @default(now())
  updatedAt    DateTime  @updatedAt
  jobs         Job[]
  documents    Document[]
}
// Full schema implemented at scaffold time to match this document.
```

Enable extension:

```sql
CREATE EXTENSION IF NOT EXISTS vector;
```

## 8. Migration policy

- One Prisma migration per milestone feature.  
- Never edit applied migrations; add new ones.  
- Re-embed job when `embeddingModel` changes (background).  

## 9. Explicitly not in MVP schema

Invoice, Payment, LedgerEntry, TimeEntry, WhatsAppMessage, Organization, OrganizationMember — deferred. Do not create placeholder tables until the roadmap milestone starts.

## Changelog

- 2026-08-07: Initial MVP database design.
