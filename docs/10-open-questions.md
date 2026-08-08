# 10 — Open Questions

Assumptions to validate with the firm before or during pilot. Resolve each item; then update the relevant chapter and mark **Resolved** here with date + decision.

## Product & workflow

| ID | Question | Assumption in spec | Status |
|----|----------|--------------------|--------|
| OQ-01 | What are the top 10 job types the firm actually uses weekly? | Free-text `jobType` with suggested seeds | OPEN |
| OQ-02 | Who may create jobs today — only managers, or seniors too? | Manager/Partner only | OPEN |
| OQ-03 | Should employees see all firm clients read-only, or only assigned? | Assigned only | OPEN |
| OQ-04 | Is there an existing shared drive folder taxonomy to migrate? | Flat list per client; no folders | OPEN |
| OQ-05 | Which documents are most painful to find (by type)? | Balance sheets, GST returns, prior ITR | OPEN |
| OQ-06 | Do Partners want clients to ever log in (portal), even later? | On hold ([11-on-hold.md](11-on-hold.md)) | OPEN |

## Knowledge & AI

| ID | Question | Assumption in spec | Status |
|----|----------|--------------------|--------|
| OQ-07 | Who is allowed to publish knowledge — all Managers or named reviewers? | Any Manager/Partner | OPEN |
| OQ-08 | Are there written SOP PDFs already, or only tribal knowledge? | Support both SOP docs + case articles | OPEN |
| OQ-09 | Any ban on sending client data to cloud LLMs? | Allowed with API no-retention settings | OPEN |
| OQ-10 | Preferred language for AI answers — English only or Hindi mix? | English | OPEN |

## Compliance & ops

| ID | Question | Assumption in spec | Status |
|----|----------|--------------------|--------|
| OQ-11 | Data residency requirements (India-only)? | Prefer APAC; document if US regions used | OPEN |
| OQ-12 | How long must documents be retained? | Forever (no auto-delete) | OPEN |
| OQ-13 | Approximate client count and docs per year? | &lt; 5k clients, &lt; 50k docs for FTS choice | OPEN |
| OQ-14 | Existing tools to replace first (Excel, Drive, WhatsApp habits)? | Unknown — observe a day in office | OPEN |

## Commercial (later)

| ID | Question | Assumption in spec | Status |
|----|----------|--------------------|--------|
| OQ-15 | Is ₹1–2 lakh/year the target price, or one-time license? | Rough target only; not designing billing yet | OPEN |
| OQ-16 | Multi-branch firms need multi-entity inside one tenant? | Single firm single entity for v1 | OPEN |

## Field research prompt

Before Milestone 2 ships, spend one hour watching the firm work. Capture every instance of:

1. “Where is that file?”  
2. “Who is handling this client?”  
3. “How did we solve this last year?”  

File notes under `docs/research/` (create when first observation happens) and link findings back to OQ rows.

## Changelog

- 2026-08-07: Initial open questions list.
- 2026-08-07: Aligned portal/commercial notes with 11-on-hold.md.
