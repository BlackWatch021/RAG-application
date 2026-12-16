# v1 backend

Express API for the "understand the fine print" platform: upload documents to a space, then ask questions and get streamed answers that cite file and page. The design is in [../System Design/DESIGN.md](../System%20Design/DESIGN.md).

| Part | Choice |
|---|---|
| API | Express 5 + TypeScript, run with `tsx` |
| Database | Supabase Postgres + **pgvector**, through **Drizzle** |
| Files | Supabase Storage (private bucket) |
| Embeddings | `bge-small-en-v1.5`, local (Transformers.js), 384 numbers, batches of 16 |
| LLMs | Gemini API: **Gemma** rewrites follow-ups, **Flash Lite** writes answers (Gemma is the fallback) |

> Practising? The `v1-todos` branch has the same project with the 6 RAG files in `src/rag/` emptied into numbered TODOs.

## Folder map

```
src/
├── index.ts            starts the API, the worker, and loads the embedding model
├── config.ts           every non-secret setting (chunk size, limits, models)
├── env.ts              secrets from .env, checked at startup
├── worker.ts           background ingest: pending → processing → ready / failed
├── events.ts           status-change notice board (worker → SSE)
├── db/                 schema.ts (6 tables) + client.ts (connection)
├── auth/               JWT cookie + requireAuth middleware
├── lib/                errors, Storage, ownership checks, SSE helper,
│                       add-document (store + queue), sample-space (for new accounts)
├── chat/               fallback.ts (Flash Lite → backup key → Gemma), daily-limit.ts
├── routes/             auth, spaces, documents, chat
└── rag/
    ├── extract.ts      PDF / text → pages (unpdf)
    ├── chunk.ts        pages → 800/150 chunks with page numbers
    ├── embed.ts        chunks / questions → vectors (batched)
    ├── ingest.ts       file → pages → chunks → vectors → chunks table
    ├── search.ts       top-5 chunks in a space (pgvector cosine distance, HNSW)
    ├── rewrite.ts      follow-up → standalone question (Gemma)
    ├── answer.ts       prompt + streamed answer + citations → sources
    ├── instructions.ts per-space presets (insurance, manual, general)
    └── gemini.ts       the Gemini client
scripts/                try:* checks, sample PDF generator
drizzle/                generated SQL migrations
samples/                sample-health-policy.pdf (fictional, 3 pages)
```

## Setup

1. **Node 22 or newer** (`node -v`). The PDF library fails on Node 20 with `Iterator is not defined`.
2. **Supabase**:
   - Create a project.
   - **Database → Extensions**: enable `vector`.
   - **Storage**: create a **private** bucket called `documents`.
3. **`.env`**: copy `.env.example` to `.env` and fill in every value. Check the Gemma model id in AI Studio and update `REWRITE_MODEL` in `src/config.ts` if it differs.
4. Install, create the tables, start:
   ```bash
   npm install
   npm run db:migrate
   npm run dev
   ```
5. Check it:
   - http://localhost:4000/health shows `{ "ok": true }`
   - http://localhost:4000/health/db shows `{ "database": "ok", "pgvector": "0.8.x" }`
   - The terminal shows `Embedding model loaded`. The first start downloads the model (~130 MB), which can take a few minutes.

## How a document becomes searchable

1. `POST /spaces/:id/documents` checks the file (PDF, ≤ 10 MB, ≤ 100 pages, ≤ 5 documents per user), saves it to Storage, inserts a `pending` row and replies **202** straight away.
2. The **worker** (same process) claims it, then marks it `processing`.
3. It runs extract → chunk → embed, then saves the chunks in one transaction.
4. It sets the status to `ready`, or to `failed` with a reason:
   - scanned PDF, too long, etc.: fails straight away
   - network or Storage errors: retried up to 3 times
5. Each change is saved in `document_events` and pushed to the browser over SSE.
6. After a restart, documents left in `processing` go back to the queue.

## How a question is answered

1. Checks the user's daily limit: 15 questions per day, otherwise **429**.
2. Loads the last 2 Q&A of this space.
3. **Rewrites** follow-ups so the search understands them. Tries Gemma 31B, then Gemma 26B (15 s each); a model that fails is skipped for 2 minutes. Flash Lite is never used here, so its calls are kept for answers. If both fail, the search uses the previous question + the new one. The first message skips this step.
4. **Embeds** the question and searches the **top 5** chunks of this space.
5. **Streams** the answer from Flash Lite over SSE. If the main key's Flash Lite limit is reached (429) and `GEMINI_API_KEY_BACKUP` is set, Flash Lite answers on the backup key. If that fails too, or Flash Lite fails another way before writing anything, Gemma answers with a smaller prompt, retrying after 2, 4 and 8 seconds.
6. Maps the citations `[n]` back to file + page, then saves the turn. A failed answer isn't saved and doesn't count toward the limit.

## API

| Method | Path | What it does |
|---|---|---|
| POST | /auth/signup | Create an account `{ email, password, username?, firstName?, lastName? }`. Also creates a "Sample: Health insurance" space with the fictional policy, so new users can ask questions right away |
| POST | /auth/login, /auth/logout | Log in / out (httpOnly cookie) |
| GET | /me | The logged-in user, plus `messagesLeftToday` |
| GET, POST | /spaces | List / create `{ name, type: insurance \| manual \| general, instructions? }` |
| GET, PATCH, DELETE | /spaces/:spaceId | One space (DELETE also removes its files) |
| GET | /spaces/:spaceId/documents | List with status |
| POST | /spaces/:spaceId/documents | Upload a PDF (multipart field `file`) or paste text (JSON `{ title, text }`) → 202 |
| GET | /spaces/:spaceId/documents/events | **SSE** status updates: `snapshot`, then `status` events |
| GET, DELETE | /documents/:documentId | One document's status / delete it, its chunks and file |
| GET | /documents/:documentId/file | A temporary download link |
| GET | /spaces/:spaceId/messages | Chat history, oldest first |
| POST | /spaces/:spaceId/chat | Ask `{ question }`. **SSE** reply: `meta`, `token`…, `sources`, `done` (or `error`). Each source is `{ fileName, page, refs }`: `refs` lists the `[n]` markers that point to it |

The browser's `EventSource` only does GET. So `/documents/events` can use it, but the chat (a POST) is read with `fetch()` and a stream reader. The frontend (`v1/client`) calls all of these through its own `/api/*` path, which Next.js forwards here, so the browser sees one site and the cookie stays first-party.

## Trying it with curl

In Git Bash. In PowerShell use `curl.exe`, or use Postman. `cookies.txt` keeps you logged in between commands; it's git-ignored.

```bash
# Sign up (sets the cookie)
curl -c cookies.txt -H "Content-Type: application/json" \
  -d '{"email":"me@example.com","password":"password123"}' http://localhost:4000/auth/signup

# Create a space → copy its "id"
curl -b cookies.txt -H "Content-Type: application/json" \
  -d '{"name":"My Insurance","type":"insurance"}' http://localhost:4000/spaces

# Watch status updates (leave it running in a second terminal)
curl -N -b cookies.txt http://localhost:4000/spaces/<spaceId>/documents/events

# Upload the sample policy → watch it go pending → processing → ready
curl -b cookies.txt -F "file=@samples/sample-health-policy.pdf" http://localhost:4000/spaces/<spaceId>/documents

# Ask (streams), then a follow-up
curl -N -b cookies.txt -H "Content-Type: application/json" \
  -d '{"question":"Am I covered for dental?"}' http://localhost:4000/spaces/<spaceId>/chat
curl -N -b cookies.txt -H "Content-Type: application/json" \
  -d '{"question":"What about my wife?"}' http://localhost:4000/spaces/<spaceId>/chat
```

## Checks

| Command | Checks | Needs |
|---|---|---|
| `npm run typecheck` | TypeScript types | nothing |
| `npm run try:extract -- [file.pdf] [--full]` | Text extracted per page | nothing |
| `npm run try:chunk` | Chunk sizes, overlap, page numbers | nothing |
| `npm run try:embed` | Batching, 384 dims, ranking | nothing |
| `npm run try:ingest -- <documentId>` | Rows saved, no duplicates on re-run | DB |
| `npm run try:search -- <spaceId> "question"` | Top 5 with scores and full text | DB |
| `npm run try:rewrite` | Follow-ups become standalone | Gemini key |
| `npm run try:answer -- <spaceId> "question" [--followup]` | Prompt, streaming, citations | DB + Gemini key |
| `npm run try:backup` | The backup Gemini key answers | `GEMINI_API_KEY_BACKUP` |
