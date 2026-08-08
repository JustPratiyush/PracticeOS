# 06 — AI, RAG, Document Intelligence & Knowledge Base

This is the differentiating subsystem. The LLM is a reasoning engine; **validated firm knowledge + retrieved client context** is the product.

---

## 1. Goals

1. Answer employee questions grounded in *this* client’s documents, *this* job, firm SOPs, and **published** knowledge.  
2. Extract useful metadata from uploaded files so humans and search can find them.  
3. Turn completed work into institutional memory via a human approval loop (Git metaphor: propose → review → merge).  
4. Never silently poison the knowledge base with unreviewed AI output.

## 2. Non-goals (MVP)

- Autonomous agents that file returns or click government portals.  
- Fine-tuning custom models.  
- Multi-agent swarms.  
- Guaranteeing legal correctness — UI must state: *AI assists; human remains responsible.*

## 3. High-level AI architecture

```mermaid
flowchart TD
  user[EmployeeQuestion] --> api[ChatAPI]
  api --> auth[AuthAndScopeCheck]
  auth --> embedQ[EmbedQuery]
  embedQ --> retrieve[RetrieveChunks]
  retrieve --> clientCtx[ClientAndJobMetadata]
  retrieve --> docs[DocumentChunks]
  retrieve --> kb[PublishedKnowledgeChunks]
  clientCtx --> prompt[PromptAssembly]
  docs --> prompt
  kb --> prompt
  prompt --> claude[Claude]
  claude --> cite[AttachCitations]
  cite --> save[PersistMessages]
  save --> ui[ReturnAnswer]
```

---

## 4. Document intelligence pipeline

### 4.1 Trigger

On `DocumentVersion` create (or retry): emit Inngest event `document/ingest`.

### 4.2 Pipeline steps

```mermaid
flowchart LR
  A[PENDING] --> B[DownloadFromR2]
  B --> C[ExtractText]
  C --> D[ExtractMetadata]
  D --> E[Chunk]
  E --> F[Embed]
  F --> G[WriteChunks]
  G --> H[READY]
  C --> X[FAILED]
  D --> X
  E --> X
  F --> X
```

| Step | Behavior |
|------|----------|
| Download | Fetch bytes from R2 via `storageKey` |
| Extract text | PDF: `pdf-parse` or similar; DOCX: mammoth; images: skip OCR in MVP **or** optional Claude vision for short scans; XLSX: sheet text concat capped |
| Extract metadata | Claude structured output: companyName, pan, gstin, financialYear, documentKind, period, notes[] — merge into `extractedMeta` jsonb; also update Document.title if still default filename |
| Chunk | ~500–800 tokens, 80–100 token overlap; keep page number when available |
| Embed | OpenAI `text-embedding-3-small` → `vector(1536)`; store `embeddingModel` |
| Index | Delete prior chunks for this `documentVersionId`, insert new; update Document.status / searchVector |

**Idempotency:** key on `documentVersionId`. Re-running replaces chunks for that version only.

**Failure:** set `FAILED`, `processingError` message; allow manual retry.

### 4.3 Metadata schema (`extractedMeta`)

```json
{
  "companyName": "string|null",
  "pan": "string|null",
  "gstin": "string|null",
  "financialYear": "string|null",
  "documentKind": "balance_sheet|gst_return|bank_statement|itr|other|null",
  "period": "string|null",
  "parties": ["string"],
  "importantNotes": ["string"],
  "confidence": 0.0
}
```

Do not auto-overwrite Client.pan/gstin from metadata without human confirm (show “suggested fields” UI stretch goal; MVP: store on document only).

### 4.4 Pitfalls and simpler choices

| Pitfall | Choice |
|---------|--------|
| Full OCR platform | Text-native PDFs first; vision only if needed later |
| Embedding entire 200-page PDF as one vector | Chunk |
| Blocking HTTP on ingest | Always Inngest |
| Auto-updating client master from AI | Suggestions only / document meta only |

---

## 5. Retrieval (RAG)

### 5.1 Query-time algorithm

Given `userId`, `clientId?`, `jobId?`, `question`:

1. **Authorize** scope (must access client if provided).  
2. **Embed** question.  
3. **Retrieve candidates** (top `k` each, then merge):  
   - Document chunks where `clientId` matches (and `jobId` match boosted).  
   - Knowledge chunks where source is `PUBLISHED` revision (firm-wide).  
4. **Filter** cosine/distance threshold; drop weak matches.  
5. **Diversify** — max N chunks per source document to avoid one PDF dominating.  
6. **Assemble** context pack ≤ token budget (e.g. 6–12 chunks).  
7. **System prompt** includes firm disclaimer, citation format rules, and structured client/job summary (name, PAN, GSTIN, job type, period, status, due date).  
8. Call Claude; require citations by chunk id.  
9. Map chunk ids → user-visible citations `{ type, id, title, excerpt }`.

### 5.2 Retrieval SQL sketch

```sql
SELECT id, content, metadata, source_type, document_version_id, knowledge_revision_id,
       embedding <=> $query_embedding AS distance
FROM document_chunk
WHERE (
  (client_id = $client_id)
  OR (source_type = 'KNOWLEDGE_REVISION')
)
ORDER BY distance
LIMIT 40;
```

Then apply publish checks for knowledge joins in application code.

### 5.3 Prompt contract (normative intent)

System instructions must include:

- Answer using provided context; if insufficient, say what is missing.  
- Do not invent circular numbers, due dates, or legal conclusions not supported by context.  
- Cite sources as `[n]` matching the context list.  
- Prefer firm published knowledge over generic practice when both appear.  
- Reminder: human professional remains responsible.

### 5.4 Conversation memory

- Persist full messages.  
- For follow-ups, include last `m` turns (e.g. 6) plus fresh retrieval each turn (do not rely on chat history alone for facts).

### 5.5 Cost controls

| Control | Value |
|---------|--------|
| Max user message length | 4k chars |
| Max chunks in context | 12 |
| Max output tokens | 2k |
| Daily per-user soft cap | Configurable; log and warn |
| Kill switch | `AI_ENABLED=false` returns 503 with friendly message |

---

## 6. Knowledge Base (harder than “just ChatGPT”)

### 6.1 Why it is hard

ChatGPT answers once. A firm knowledge system must:

- Capture tacit expertise from real cases.  
- Prevent incorrect advice from becoming doctrine.  
- Version and cite.  
- Retrieve the right article years later.  
- Stay consistent as law and firm policy change.

### 6.2 Lifecycle (Git metaphor)

```mermaid
flowchart TD
  done[JobCompletedOrManual] --> propose[ProposeKnowledge]
  propose --> draftAI[ClaudeDraftsArticle]
  draftAI --> draft[DRAFT]
  draft --> submit[SubmitForReview]
  submit --> pending[PENDING_REVIEW]
  pending --> edit[ManagerEdits]
  edit --> publish[PUBLISHED]
  pending --> reject[REJECTED]
  publish --> embed[ChunkAndEmbedRevision]
  embed --> retrieveable[AvailableToRAGAndSearch]
```

| State | Who | Meaning |
|-------|-----|---------|
| DRAFT | Author | Editable, not searchable |
| PENDING_REVIEW | Author → reviewers | In queue |
| PUBLISHED | Manager/Partner | Live firm memory |
| REJECTED | Manager/Partner | Hidden; reason stored in activity metadata |

### 6.3 Propose flow

**Inputs:** `sourceJobId` (optional), free-text notes, optional linked document ids.

**AI draft fields:**

- `title`  
- `summary` (≤ 280 chars)  
- `bodyMarkdown` (problem → approach → pitfalls → checklist)  
- `checklist` jsonb array of steps  
- `tags` (e.g. `gst`, `gstr-3b`, `delhi`)  
- `citations` (job id, document ids)

Author edits before submit. **Nothing embeds until PUBLISHED.**

### 6.4 Publish flow

1. Manager reviews diff (MVP: read full markdown).  
2. On publish: create/finalize `KnowledgeRevision`, set article status, `publishedAt`, `currentRevisionId`.  
3. Enqueue `knowledge/embed` for that revision.  
4. Prior published revision chunks: mark obsolete by deleting old revision chunks or filtering to `currentRevisionId` only (recommended: only current revision embedded).  
5. Activity `KNOWLEDGE_PUBLISHED`.

### 6.5 Edits after publish

Editing creates a new revision in `DRAFT` or directly `PENDING_REVIEW` (MVP: Manager can publish a new revision immediately). Old revisions remain for audit; only current is embedded.

### 6.6 What never happens

- Auto-publishing copilot answers into the KB.  
- Employee self-publishing.  
- Embedding rejected/draft content.

### 6.7 Acceptance criteria

1. Draft article not returned by search or RAG.  
2. After publish, a related copilot question cites the article.  
3. Rejected article never embeds.  
4. New revision replaces retrieval content.

---

## 7. SOPs vs Knowledge articles

| Type | MVP handling |
|------|----------------|
| Formal SOP PDFs | Upload as Documents into a designated “Firm SOPs” client **or** a `clientId = null` document convention — **Decision:** create a system Client named `_Firm Library` (hidden from normal lists optional) and upload SOPs there; alternatively tag documents `documentKind=sop`. Prefer tag + firm-wide retrieval for chunks with `metadata.firmWide=true` set at upload by Manager. |
| Case-derived knowledge | Knowledge articles with approval |

**Locked approach:** Managers can mark a Document as `firmWide: true` in metadata at upload (checkbox “Firm SOP / shared reference”). Those chunks are retrievable without client scope, like knowledge.

---

## 8. Citation UX

Assistant message renders:

- Answer body with `[1]`, `[2]` markers.  
- Footer list: title, type (Document / Knowledge), link to open source, short excerpt.

If the model omits citations but chunks were provided, still attach top used chunk ids from a tool-less heuristic: prefer model-structured JSON response:

```json
{
  "answerMarkdown": "...",
  "citations": [{ "chunkId": "...", "label": "..." }]
}
```

Ask Claude for JSON mode / structured output where available; fall back to prose + server-side attachment of retrieved chunk list.

---

## 9. Evaluation (lightweight)

Before calling the MVP “done” for AI:

1. Golden set of 10 questions with expected source docs (hand-authored with the firm).  
2. Manually score: grounded / partially / hallucinated.  
3. Target: ≥70% grounded on golden set.

No automated eval harness required in code for MVP; keep a `docs/eval/golden-questions.md` when pilot starts.

---

## 10. Security & privacy for AI

- Send only retrieved chunks + necessary client fields to the model — not the entire database.  
- Do not train on customer data via provider opt-in features; use API tiers with no retention where available.  
- Log prompts/responses in DB for audit inside the firm; restrict export.  
- Redact secrets if ever pasted (API keys) — best-effort pattern filter optional.

---

## 11. Implementation modules (`lib/ai`)

| Module | Responsibility |
|--------|----------------|
| `embeddings.ts` | OpenAI embed + dimension assert |
| `chunking.ts` | Text splitter |
| `extract.ts` | MIME-specific text extraction |
| `metadata.ts` | Claude structured metadata |
| `retrieve.ts` | Vector query + diversify |
| `prompt.ts` | System/user assembly |
| `chat.ts` | Orchestrate turn |
| `knowledgeDraft.ts` | Propose article draft |
| `providers/anthropic.ts` | Claude client |
| `providers/openai.ts` | Embeddings client |

Inngest functions: `document/ingest`, `document/retry`, `knowledge/embed`.

---

## 12. Related documents

- Schema: [03-database.md](03-database.md)  
- Product modules: [05-modules-mvp.md](05-modules-mvp.md)  
- APIs: [07-api-contracts.md](07-api-contracts.md)

## Changelog

- 2026-08-07: Initial AI/RAG/knowledge design; human approval gated publishing locked.
