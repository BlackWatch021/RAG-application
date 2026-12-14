# v1 backend

Express API for the "understand the fine print" platform. The design is in [../System Design/DESIGN.md](../System%20Design/DESIGN.md).

| Part | Choice |
|---|---|
| API | Express 5 + TypeScript, run with `tsx` |
| Database | Supabase Postgres + **pgvector**, through **Drizzle** |
| Files | Supabase Storage (private bucket) |
| Embeddings | `bge-small-en-v1.5`, local (Transformers.js), 384 numbers |
| LLMs | Gemini API: **Gemma** rewrites follow-ups, **Flash Lite** writes answers |

## Folder map

```
src/
├── index.ts            starts the API
├── config.ts           every non-secret setting (chunk size, limits, models)
├── env.ts              secrets from .env, checked at startup
├── db/                 schema.ts (6 tables) + client.ts (connection)
├── auth/               JWT cookie + requireAuth middleware
├── lib/                errors, Storage, ownership checks
├── routes/             auth, spaces, documents
└── rag/
    ├── types.ts        shared shapes
    ├── extract.ts      PDF / text → pages              (done)
    ├── gemini.ts       the Gemini client               (done)
    ├── instructions.ts per-space instructions          (done)
    ├── embed.ts        ★ task 1
    ├── chunk.ts        ★ task 2
    ├── ingest.ts       ★ task 3
    ├── search.ts       ★ task 4
    ├── rewrite.ts      ★ task 5
    └── answer.ts       ★ task 6
scripts/                try:* test scripts, sample PDF generator
drizzle/                generated SQL migrations (review before running)
samples/                sample-health-policy.pdf (fictional, 3 pages)
```

★ = your tasks. Each file has numbered TODOs and throws a clear "TODO" error until it's done.

## Setup

1. **Node 22 or newer** (Node 24 LTS recommended). The PDF library needs it; Node 20 fails with `Iterator is not defined`. Check with `node -v`.
2. **Supabase**:
   - Create a project.
   - **Database → Extensions** → enable `vector`.
   - **Storage** → create a **private** bucket called `documents`.
3. **`.env`**: copy `.env.example` to `.env` and fill in every value. Never paste them in chat or commit them.
4. Install and create the tables:
   ```bash
   npm install
   npm run db:migrate      # runs drizzle/0000_init.sql on Supabase
   ```
5. Start the API and check it:
   ```bash
   npm run dev
   # http://localhost:4000/health     → { "ok": true }
   # http://localhost:4000/health/db  → { "database": "ok", "pgvector": "0.8.x" }
   ```

## Your tasks (about 6 hours)

Do them in this order. Each has a script that checks it:

| # | File | Test command | Needs |
|---|---|---|---|
| 1 | `embed.ts` | `npm run try:embed` | nothing (first run downloads the model) |
| 2 | `chunk.ts` | `npm run try:chunk` | nothing |
| 3 | `ingest.ts` | `npm run try:ingest -- <documentId>` | DB + an uploaded document |
| 4 | `search.ts` | `npm run try:search -- <spaceId> "question"` | task 3 done |
| 5 | `rewrite.ts` | `npm run try:rewrite` | Gemini key |
| 6 | `answer.ts` | `npm run try:answer -- <spaceId> "question"` | tasks 3–5 done |

Tasks 1 and 2 need no database or keys, so you can start right away. Run `npm run typecheck` after each task.

Other scripts:
- `npm run try:extract -- [file.pdf] [--full]` shows the text extracted from a PDF.
- `npm run sample:pdf` recreates the sample policy.

## Trying the API (to get a spaceId and documentId)

With Git Bash, curl and a cookie file (`cookies.txt` keeps you logged in between commands). In PowerShell use `curl.exe`, or use Postman.

```bash
# 1. Sign up (sets the login cookie)
curl -c cookies.txt -H "Content-Type: application/json" \
  -d '{"email":"me@example.com","password":"password123"}' \
  http://localhost:4000/auth/signup

# 2. Create a space → copy "id" from the reply
curl -b cookies.txt -H "Content-Type: application/json" \
  -d '{"name":"My Insurance","type":"insurance"}' \
  http://localhost:4000/spaces

# 3. Upload the sample PDF → copy "documentId"
curl -b cookies.txt -F "file=@samples/sample-health-policy.pdf" \
  http://localhost:4000/spaces/<spaceId>/documents

# 4. Run your ingest on it
npm run try:ingest -- <documentId>
```

The document stays `pending` until the worker exists (milestone 6). `try:ingest` runs your ingest directly, without the worker.

## API so far

| Method | Path | What it does |
|---|---|---|
| POST | /auth/signup, /auth/login, /auth/logout | Account and login cookie |
| GET | /me | The logged-in user |
| GET, POST | /spaces | List / create spaces |
| GET, PATCH, DELETE | /spaces/:spaceId | One space |
| GET, POST | /spaces/:spaceId/documents | List / upload (PDF as `file`, or JSON `{ title, text }`) |
| GET, DELETE | /documents/:documentId | Status / delete |
| GET | /documents/:documentId/file | A temporary download link |

Coming next (Claude): the worker and status SSE (milestone 6), the chat route with SSE (milestone 7), limits and the Gemma fallback (milestone 8).
