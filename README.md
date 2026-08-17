# CA Firm Practice OS

AI-powered practice management for Chartered Accountant firms — client workspaces, jobs, documents, knowledge, and a grounded AI copilot.

**Engineering specs:** [docs/README.md](docs/README.md)

## Prototype (local)

This repo includes a runnable Next.js MVP prototype (App Router + TypeScript + Tailwind + Prisma/SQLite).

### Prerequisites

- Node.js 20+ recommended
- npm

### Setup

```bash
cp .env.example .env
npm install
npx prisma migrate dev --name init
npx prisma db seed
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Demo logins

Password for all seeded users: `password123`

| Email | Role |
|-------|------|
| `partner@demo.firm` | Partner |
| `manager@demo.firm` | Manager |
| `employee@demo.firm` | Employee |

Or use the login page’s **Enter demo** action (`POST /api/auth/demo` with `{ "role": "MANAGER" }`).

### Useful scripts

| Script | Purpose |
|--------|---------|
| `npm run dev` | Start Next.js |
| `npm run db:migrate` | Apply Prisma migrations |
| `npm run db:seed` | Reseed demo data |
| `npm run db:reset` | Reset DB + reseed |
| `npm run db:studio` | Prisma Studio |

### Environment / API keys

Copy [`.env.example`](.env.example) → `.env`.

| Variable | Required? | What it’s for |
|----------|-----------|----------------|
| `DATABASE_URL` | Yes | Local: `file:./dev.db`. Production: Turso `libsql://…` URL |
| `DATABASE_AUTH_TOKEN` | Production only | Turso auth token when `DATABASE_URL` starts with `libsql://` |
| `SESSION_SECRET` | Yes | Signs login cookies — any long random string (32+ chars in production) |
| `ANTHROPIC_API_KEY` | **Recommended** for real AI | Claude for Ask AI + knowledge drafting. From [console.anthropic.com](https://console.anthropic.com/). Without it, AI still works via a grounded **mock**. |
| `ANTHROPIC_MODEL` | Optional | Defaults to `claude-sonnet-4-20250514` |
| `AI_ENABLED` | Optional | Set `false` to kill-switch AI (`503`) |

**You do not need yet:** OpenAI, WhatsApp, email provider, Cloudflare R2, Inngest — those are later phases.

To enable live Claude: put your key in `.env`, restart `npm run dev`, then use **Ask AI** or **Propose article**.

### Deploy to Vercel (production)

Local SQLite files (`file:./dev.db`) do not work on Vercel. Use a hosted [Turso](https://turso.tech) database (SQLite-compatible, free tier).

1. Create a Turso database and copy its **libsql URL** and **auth token**.
2. In Vercel → **Settings → Environment Variables**, add for **Production** (and Preview if you use it):
   - `DATABASE_URL` = `libsql://your-db-name-your-org.turso.io`
   - `DATABASE_AUTH_TOKEN` = your Turso token
   - `SESSION_SECRET` = a long random string (32+ chars)
   - `ANTHROPIC_API_KEY` = optional for now (mock AI works without it)
3. Redeploy. The build runs `prisma migrate deploy` automatically.
4. Seed demo users once (from your machine):

```bash
DATABASE_URL="libsql://…" DATABASE_AUTH_TOKEN="…" npx prisma db seed
```

Then log in with `manager@demo.firm` / `password123`.

### Prototype notes / gaps vs full spec

- **Auth:** cookie session + bcrypt (not Better Auth yet)
- **Storage:** uploads under `public/uploads` (not Cloudflare R2)
- **Ingest:** synchronous mock READY status (not Inngest)
- **Search / RAG:** keyword/`contains` over SQLite (not Postgres FTS / pgvector)
- **AI:** Anthropic when keyed; otherwise mock answers with citations from seed chunks
- Product focus & on-hold list: [docs/11-on-hold.md](docs/11-on-hold.md) (billing/ledger/intake are planned next; multi-tenant, desktop time, gov portals, etc. stay parked)

### API surface (foundation)

Authenticated JSON routes under `/api/*`:

- `POST /api/auth/login|logout|demo`, `GET /api/me`
- `/api/clients`, `/api/jobs` (+ transition, comments)
- `/api/documents` (multipart upload)
- `/api/knowledge` (+ submit / publish / reject)
- `/api/search?q=`
- `/api/ai/conversations`, `/api/ai/ask`
