# 02 — System Architecture

## 1. Architectural intent

Boring, production-grade web stack. One Next.js application for UI + API. PostgreSQL as system of record (including vectors). Object storage for files. Background workers for slow AI/document work. No microservices for MVP.

## 2. Locked tech stack

| Layer | Choice | Rationale |
|-------|--------|-----------|
| Frontend | Next.js App Router, React, TypeScript, Tailwind, shadcn/ui | Fast iteration; one language; familiar DX |
| Backend | Next.js Route Handlers + server actions where appropriate | Avoid split repos until complexity forces NestJS |
| ORM | Prisma | Typed schema; migrations |
| Database | PostgreSQL + `pgvector` | One DB for relational + embeddings |
| Auth | **Better Auth** | Email/password + sessions; fits Next.js |
| Files | Cloudflare R2 (S3 API) | Cheap egress; durable blobs |
| Background jobs | **Inngest** | Durable functions for ingest/embed without owning Redis |
| LLM | Anthropic Claude (chat + summarization) | Quality for reasoning over firm docs |
| Embeddings | OpenAI `text-embedding-3-small` (default) | Cost/quality; store model name with vectors |
| Search | PostgreSQL FTS (`tsvector`) | Good enough &lt; ~50k documents |
| Hosting | Vercel (app) + Neon or Supabase Postgres + R2 | Simple ops for single-tenant |
| Errors | Sentry | Client + server |
| Email (ops only) | Resend (invites optional) | Not client intake |

**Rejected for MVP:** separate NestJS service, Elasticsearch/Meilisearch, WhatsApp Business API, desktop agents, Kafka, Redis-as-primary-queue.

## 3. Component diagram

```mermaid
flowchart TB
  subgraph clients [Clients]
    Browser[Browser]
  end

  subgraph vercel [Vercel]
    NextApp[NextjsApp]
    API[RouteHandlers]
  end

  subgraph data [DataPlane]
    PG[(PostgreSQL_pgvector)]
    R2[(CloudflareR2)]
  end

  subgraph async [Async]
    Inngest[InngestWorkers]
  end

  subgraph ai [AIProviders]
    Claude[AnthropicClaude]
    Embed[OpenAIEmbeddings]
  end

  Browser --> NextApp
  NextApp --> API
  API --> PG
  API --> R2
  API --> Inngest
  Inngest --> PG
  Inngest --> R2
  Inngest --> Claude
  Inngest --> Embed
  API --> Claude
```

## 4. Logical modules (application folders)

Target monorepo layout (single Next.js app for MVP):

```text
/
  apps/web/                 # or root next app — pick one at scaffold time
    app/                    # App Router pages + api
    components/
    lib/
      auth/
      db/                   # prisma client
      storage/              # R2 helpers
      search/
      ai/                   # retrieval, prompt assembly, clients
      jobs/                 # Inngest client + function defs
    prisma/
      schema.prisma
  docs/                     # this specification
```

**Decision:** Prefer `apps/web` only if a second package appears; otherwise root-level Next.js is fine. Do not introduce a Turborepo monorepo until a second deployable exists.

Service layering inside `lib/`:

1. **Route handlers** — auth, validation, HTTP mapping.  
2. **Services** — business rules (jobs state machine, knowledge publish).  
3. **Repositories** — Prisma queries.  
4. **Integrations** — R2, Claude, OpenAI, Inngest.

No business logic in React components beyond UI state.

## 5. Request flows

### Sync (CRUD)

```text
Browser → Next.js API → Prisma → PostgreSQL → JSON response
```

### Document upload

```text
Browser → presigned URL (or multipart via API)
       → R2 put
       → API creates Document row (PENDING)
       → enqueue Inngest ingest
       → worker: extract → chunk → embed → READY
```

### Copilot turn

```text
Browser → /api/ai/chat
       → auth + load client/job scope
       → embed query
       → vector + metadata retrieval
       → assemble prompt with citations
       → Claude
       → persist messages + return answer + citations
```

## 6. Tenancy model

**Single-tenant v1.** One deployment = one firm. No `organizationId` required in MVP tables.

When commercializing, introduce organizations and row-level scoping (roadmap stub). Do not premature-abstract every query behind tenancy middleware now — keep code simple and document the future migration in [09-roadmap.md](09-roadmap.md).

## 7. Environment configuration

| Variable | Purpose |
|----------|---------|
| `DATABASE_URL` | Postgres connection |
| `BETTER_AUTH_SECRET` | Auth signing |
| `BETTER_AUTH_URL` | App base URL |
| `R2_ACCOUNT_ID` / `R2_ACCESS_KEY_ID` / `R2_SECRET_ACCESS_KEY` / `R2_BUCKET` / `R2_ENDPOINT` | Object storage |
| `ANTHROPIC_API_KEY` | Claude |
| `OPENAI_API_KEY` | Embeddings |
| `INNGEST_EVENT_KEY` / `INNGEST_SIGNING_KEY` | Background jobs |
| `SENTRY_DSN` | Errors |
| `AI_ENABLED` | Kill-switch (`true`/`false`) |

Never commit secrets. Use `.env.example` with empty values at scaffold time.

## 8. Deployment sketch

```mermaid
flowchart LR
  Dev[LocalDev] --> VercelPreview[VercelPreview]
  VercelPreview --> VercelProd[VercelProduction]
  VercelProd --> Neon[(NeonPostgres)]
  VercelProd --> R2[(R2Bucket)]
  InngestCloud[InngestCloud] --> VercelProd
```

- Migrations run via Prisma in CI/CD before promote.  
- Preview environments may share a non-prod DB or use Neon branches.  
- R2: separate `dev` and `prod` buckets.

## 9. Scaling posture (MVP)

| Concern | Approach |
|---------|----------|
| Concurrent users | Tens of staff — Next.js + Postgres is enough |
| Documents | Object storage + async workers; no sync OCR in request path |
| Vector search | `pgvector` IVFFlat/HNSW when row counts grow; start with exact/small indexes |
| AI cost | Cap max context chunks; log tokens; `AI_ENABLED` flag |
| Search | FTS first; add Meilisearch only if FTS quality fails |

## 10. Cross-cutting concerns

- **Idempotency:** Inngest functions idempotent on `documentId` + version.  
- **Soft failures:** Document `FAILED` with retry button; never block job UI.  
- **Timezones:** Store UTC; display Asia/Kolkata.  
- **Currency/locale:** INR / en-IN for future billing stubs; irrelevant to MVP UI copy.

## 11. Related documents

- Schema: [03-database.md](03-database.md)  
- Auth: [04-auth-rbac.md](04-auth-rbac.md)  
- AI: [06-ai-rag-knowledge.md](06-ai-rag-knowledge.md)  
- APIs: [07-api-contracts.md](07-api-contracts.md)

## Changelog

- 2026-08-07: Initial system architecture; stack locked (Better Auth, Inngest, Claude + OpenAI embeddings, R2, pgvector).
