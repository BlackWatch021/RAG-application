# v1 High-Level Design: "Understand the Fine Print"

> How to use this file: answer each question under **Your answer:**. Short answers are fine, bullet points too.
> Hints (💡) point you in a direction; they're not the answer. If you're stuck on one, skip it and come back.
> Target scale: **50–100 users**. Design for that, and describe growth only in section 11.

---

## 0. One-line summary

**Q0.** In one or two sentences, what does this product do and for whom?

**Your answer:**
Helps people understand long documents like insurance policies: they upload them once, then ask questions in plain language (including follow-ups) and get answers that cite the exact file and page, instead of searching the fine print themselves.

---

## 1. Functional requirements (what the system DOES)

**Q1.1** List everything a user can do, as "A user can …" lines. (💡 think: account, spaces, documents, chat)

**Your answer:**

1. A user can sign up, log in and log out.
2. A user can create, rename and delete a **space** (e.g. "My Insurance"). A space holds **several documents**.
3. A user can give a space a type or instructions (e.g. insurance, manual), which shape how answers are written.
4. A user can add a document to a space by uploading a PDF or pasting text.
5. A user can see each document's status: processing, ready or failed.
6. A user can delete a document (its chunks are deleted too), or replace it by deleting it and uploading a new version.
7. A user can ask questions in a space; answers come only from that space's documents.
8. A user can ask follow-up questions that depend on the earlier messages.
9. A user can see the sources (file + page) for each answer.

**Q1.2** How does a document get in: upload, paste, or both? Which file types in the MVP?

**Your answer:**
Both: the user can upload a PDF or paste text. For files, only PDFs in the MVP (text-based, not scanned). Pasted text skips the extraction step; the rest of the pipeline is the same.

**Q1.3** What does an answer look like? What must every answer include? (💡 v0 had citations and "I don't know")

**Your answer:**
Every answer must:

- **Use only the space's documents**, not the model's general knowledge. No LLM can promise zero hallucination; we reduce it with strict prompt rules and citations, and measure it with an eval set.
- **Cite its sources** after each fact: file name + page number (or section, for pasted text).
- **Say "I don't know based on your documents"** when the documents don't contain the answer, instead of guessing.
- Follow the space's instructions (e.g. for insurance: "Yes / No / It depends", plus the clause and any exclusions).

**Q1.4** What should happen with a follow-up question like "What about my wife?" right after "Am I covered for dental?"

**Your answer:**
It's a valid follow-up, so the bot should answer it. The search only sees the text it's given, and "What about my wife?" says nothing about dental, so it would find the wrong chunks. So, before searching:

1. **Rewrite** (Gemma): history + "What about my wife?" → "Is my wife covered for dental treatment?"
2. **Search** with the rewritten question → the dental chunks of this space.
3. **Answer** (Flash Lite): recent history + chunks + question → answer with citations.

Only if the policy really doesn't say is the answer "I don't know". The first message of a chat skips step 1 (there's no history to use).

**Q1.5** What is NOT in the MVP? List at least 3 things you're deliberately leaving out.

**Your answer:**

1. Multiple uploads at a time
2. Sharing a space with others
3. Images, diagrams and scanned PDFs (no OCR)
4. Large files (above the upload limit, e.g. 10 MB)
5. Other file types (Word, web pages, etc.)
6. Comparing two documents side by side
7. Clicking a citation to open the page
8. An effort option for the LLM
9. Choosing the model

---

## 2. Non-functional requirements (how WELL it does it)

**Q2.1** Latency: how long is acceptable for (a) the first words of an answer to appear, and (b) a 30-page PDF to become "ready"?

**Your answer:**
a. **First words within ~3 seconds**, which is why answers are **streamed (SSE) in the MVP**. A follow-up makes two calls one after the other (rewrite, then answer), so without streaming the user would wait about 4–6 seconds for the full answer. With streaming, words appear while the rest is still being written. The UI shows a "thinking…" state until the first words arrive.
b. **Up to 1–2 minutes is acceptable**; realistically it should be under 30 seconds (about 139 chunks at roughly 20 chunks per second is about 7 seconds of embedding, plus extraction). Meanwhile the user sees the document's status (processing → ready).

**Q2.2** Privacy: who can see a user's documents? What do you tell users about the Gemini free tier?

**Your answer:**

- **Only the owner** can see their spaces, documents and chats. There's no sharing in the MVP, and every API request is checked against the logged-in user (see Q9.4).
- **Uploading stays on our side:** extraction and embedding run on our server, so nothing goes to Google at upload time.
- **Asking sends parts of the documents to Google:** the matching chunks (and the question and recent history) go into the Gemini prompt. On the free tier, Google may use prompts to improve its models.
- So the **warning is shown at upload time**, before the user adds anything: "Don't upload real personal documents; use sample policies." The README says the same.

**Q2.3** Cost: what's the monthly budget? What does that rule out?

**Your answer:**
**$0 per month.** That rules out:

- Paid LLMs or paid tiers (so prompts may be used by Google, and the daily quota is fixed)
- Paid hosting, so free tiers with their limits (sleeping servers, little RAM)
- Paid OCR or document-parsing services (so no scanned PDFs)
- Inviting real users with real policies (because of the free-tier privacy terms)

**Q2.4** Availability: what happens if the site is down for an hour? Does it matter at this scale? (💡 also: Supabase free projects pause after a week of inactivity)

**Your answer:**
It doesn't matter much: it's an MVP with no paying users, so an hour of downtime does no real harm. Things to remember:

- A Supabase free project pauses after about a week without activity and has to be restored by hand from the dashboard. **Check it before any demo or interview.**
- Free hosting may "sleep" when idle, so the first request after a while can be slow.

---

## 3. Back-of-envelope numbers

### Numbers to work with (assumptions)

- **100** users in total
- **30** of them are active on a given day
- Each user uploads **5 documents**
- Each document has **30 pages**, with about **3,000 characters per page**
- Each PDF file is about **1 MB**
- Chunks are 800 characters with 150 overlap, so **a new chunk starts every 650 characters**
- Each chunk takes about **4 KB** in the database (vector + text + search index)
- Each active user sends **10 messages per day**
- Each message needs **2 Gemini calls** (1 to rewrite the question, 1 to answer it)
- Each message uses about **2,500 tokens** in total (both calls together)
- At the busiest minute, **5 users** send a message at the same time

### Limits (free tiers)

- Supabase: **500 MB** database, **1 GB** file storage
- Gemini 3.5 Flash Lite (main): **15** calls per minute, **500** calls per day
- Gemma 4 31B (backup): **30** calls per minute, **14,400** calls per day, **16,000 tokens per minute**

### Calculate

1. Total documents and total chunks.
   Total Documents = 100*5=500 documents in total
   Total Characters = 500*30\*3000=45000000 characters in total
   Total Chunks = characters / (chunk size-overlay)= 45000000/(800-150)= 69,230.76~ 69,231 chunks
2. Database size for all chunks. Does it fit in 500 MB?
   Chunks size = 69,231 × 4 KB = 276,924 KB ≈ 277 MB
   Yes, it fits, but it's **55% of the 500 MB** before users and messages. If users upload 10 documents each, it's full, so we need a per-user document limit (Q9.3).
3. File storage for all PDFs. Does it fit in 1 GB?
   File storage = 500 × 1 MB = 500 MB ≈ 0.5 GB
   Yes, but it's half of the 1 GB. It must go in Supabase Storage, not the database: chunks + PDFs (777 MB) wouldn't fit in the 500 MB database.
4. Gemini calls per day. Does it fit in 500? If not, how many messages per day can the whole app handle?
   Call per day = 500
   active users = 30\*10=300 messages,
   Gemini takes two rounds = 600 calls.
   so we are short by 100 calls.
   The whole app can handle 500 ÷ 2 = **250 messages/day** (about 8 per active user).
5. Gemini calls at the busiest minute. Does it fit in 15 per minute?
   5 users × 2 calls = **10 calls/minute**, which fits in 15 ✅. At most 15 ÷ 2 ≈ 7 messages can arrive in the same minute.
6. On the Gemma backup: how many messages per minute fit in 16,000 tokens per minute?
   16,000 ÷ 2,500 = 6.4, so **about 6 messages per minute**. That fits the busiest minute (5 messages), but only just. On Gemma the token limit runs out before the 30 calls/minute do.

> Tip: 1 KB ≈ 1,000 bytes, 1 MB ≈ 1,000 KB. Round aggressively.

**Q3.1** Which limit do you hit first? What does that mean for the design?

**Your answer:**
The **daily Gemini limit** is hit first: we need 600 calls/day but Flash Lite allows only 500. The per-minute limit is fine (10 calls at the busiest minute vs 15 allowed), and storage fits too.

(Extra API keys won't help: the limit is per Google Cloud project, not per key, and spreading across projects to dodge limits is likely against Google's terms.)

Design changes:

1. **Skip the rewrite on the first message** of a chat: there's no history, so there's nothing to rewrite.
2. **One model per job:** rewrite follow-ups with **Gemma 4 31B** (14,400/day, an easy task), answer with **Flash Lite**.
   - Flash Lite: 300 messages × 1 call = **300 calls/day**, which fits in 500 ✅
   - Gemma: at most 300 rewrites/day, which fits easily in 14,400 ✅ (about 500 tokens each, so ~32 rewrites/min fit in its 16K tokens/min)
3. **Per-user daily limit** (e.g. 15 messages/day), so one user can't use up everyone's quota.
4. **Fallback:** if Flash Lite's daily quota runs out, answer with Gemma, or show "Daily limit reached, try again tomorrow".

---

## 4. Architecture

**Q4.1** List the components and give one line each on what they do and where they run. (💡 browser, Next.js, Express, worker, Postgres + pgvector, file storage, embedding model, Gemini)

**Your answer:**

| Component | What it does | Where it runs |
|---|---|---|
| Browser | The user's screen: pages, upload form, chat | The user's device |
| Next.js | Frontend only: serves the pages, which call the Express API | Vercel (free) |
| Express | Backend API: auth, spaces, documents, chat. Also hosts the worker and the embedding model | AWS EC2 t3.micro |
| Worker | Background loop that picks up `pending` documents and runs extract → chunk → embed → save | Inside the Express process (EC2) |
| Embedding model | bge-small (Transformers.js): turns chunks and questions into 384-number vectors. Loaded once, kept in RAM | Inside the Express process (EC2) |
| Postgres + pgvector | All data (users, spaces, documents, chunks with vectors, messages) and the vector search | Supabase (free) |
| File storage | The original PDFs (and pasted text as `.txt`) | Supabase Storage (free, 1 GB) |
| Gemini API | **Gemma 4 31B** rewrites follow-up questions; **Gemini 3.5 Flash Lite** writes the answers | Google's cloud (rate-limited) |

**Q4.2** Draw the boxes and arrows. ASCII is fine:

```
[Browser] → [Next.js] → ...
```

**Your answer:**

```
                ┌──> [Next.js on Vercel]   (pages only)
[Browser] ──────┤
                └──> API calls ──> [Express on EC2] ─────────> [Supabase Postgres + pgvector]
                                    ├ worker loop              [Supabase Storage (PDFs)]
                                    ├ embedding model (RAM)
                                    └──────────────────────────> [Gemini API: Gemma / Flash Lite]
```

Flow A, upload:
```
Browser → Express: check, save PDF to Storage, insert document (pending) → 202
Worker:   Storage → extract text → chunk → embed → insert chunks → status = ready
Browser ← SSE status events (processing → ready / failed)
```

Flow B, ask:
```
Browser → Express → [Gemma: rewrite if follow-up] → embed question → pgvector search (this space only)
        → [Flash Lite: answer] → stream back (SSE) → save message
```

The large-scale diagram (`design.drawio`: gateway, load balancer, replicas, cache) belongs in **section 11**, not in the MVP.

**Q4.3** Which components talk to the internet or to a paid/limited service? Which run entirely on your server?

**Your answer:**

- **Outside services with limits:**
  - Gemini API (calls per minute, calls per day, tokens per minute)
  - Supabase (500 MB database, 1 GB storage, pauses when idle)
  - Vercel and EC2 (free-tier limits; new-account EC2 credits last up to 6 months)
- **Entirely on our server:** text extraction, chunking, embedding, the worker, auth checks.
- **Only Express** talks to Supabase and Gemini. The browser never sees the database URL or the API keys.

---

## 5. Flow A: upload and ingest

**Q5.1** Write the steps from "user picks a PDF" to "document shows Ready". Number them.

**Your answer:**

1. The user picks a PDF (or pastes text) inside a space.
2. The browser sends it to `POST /spaces/:spaceId/documents`.
3. Express checks: logged in, owns the space, PDF type, ≤ 10 MB, under the document limit.
4. Express saves the file to Supabase Storage.
5. Express inserts a `documents` row with `status = 'pending'`.
6. Express replies **202 Accepted** with the `documentId`. **The request ends here.**
7. The worker picks up the pending document and sets `status = 'processing'`.
8. It downloads the file from Storage and extracts the text **page by page**.
9. It splits the text into chunks (800/150), recording the page each chunk starts on.
10. It embeds the chunks in batches (16–32 at a time).
11. It inserts all chunk rows (text, page, vector) in **one transaction**.
12. It sets `status = 'ready'`, or `'failed'` with an `error_message`.
13. Each status change is saved in the database and also sent to the browser as an **SSE event**, so it shows "Processing…" and then "Ready" straight away.

**Q5.2** Which steps happen during the HTTP request, and which happen in the background? Why?

**Your answer:**

- **During the request (fast, under 1 second):** steps 1–6 (check, save the file, insert the row, reply 202).
- **In the background:** steps 7–12 (extract, chunk, embed, save chunks).
- **Why:** processing takes seconds, and more for big files. An HTTP request shouldn't hang that long, since it could time out. The work also has to carry on even if the user closes the tab.

**Q5.3** How does the frontend learn that processing finished? (💡 polling every few seconds vs SSE vs WebSocket: which is simplest?)

**Your answer:**
**SSE:** while a space's page is open, the browser keeps one connection open, `GET /spaces/:spaceId/documents/events`, and the server pushes each status change as it happens.

How it works:

1. The browser opens it with the built-in `EventSource` (it's a GET, so `EventSource` works here; use `withCredentials: true` so the JWT cookie is sent).
2. **On connect**, the server first sends the **current status of every document** in the space, read from the database. This makes a page refresh or a reconnect show the right state.
3. When the worker changes a status, it saves it in the database **and** emits it on an in-process event emitter. The SSE route listens and forwards it to the connections for that space.
4. If the connection drops, `EventSource` **reconnects automatically**, and step 2 catches the page up.
5. The server sends a small "keep-alive" comment every ~25 seconds, so proxies don't close an idle connection (nginx also needs `proxy_buffering off`).

Why SSE: updates appear instantly, it's one connection per space instead of repeated requests, and it's the same technique as the chat stream (Q8.1).

Limit: this works because the worker and the SSE route run **in the same process** (one server). With several servers, the worker on one server can't reach a connection held by another, so they'd need something like Redis pub/sub in between (section 11). Polling `GET /documents/:documentId` stays available as a fallback.

**Q5.4** Where is the original PDF kept, and do you need to keep it at all after extraction?

**Your answer:**
In **Supabase Storage** (1 GB), **not in the database**: chunks (~277 MB) plus PDFs (~500 MB) wouldn't fit in the 500 MB database. The `documents` row only keeps the file's `storage_path`. Pasted text is also saved there, as a `.txt` file, so both kinds go through the same pipeline.

Yes, keep it:

1. The user can see and download what they uploaded.
2. **Re-processing:** when chunking improves (e.g. heading-based), every document has to be processed again from its original file.

**Q5.5** Pasted text vs PDF: which steps differ? How does a citation look for pasted text (no pages)?

**Your answer:**
Only the extraction step differs. A PDF needs its text extracted first; pasted text is already text. Everything after that (chunk, embed, save) is the same.

The difference is page numbers. A PDF gives a clear page for each chunk; pasted text has none, so `page` is empty (NULL). Its citation uses the document's title and the chunk's position instead, e.g. **"Car policy notes · part 3"**, or the nearest heading if the text has headings.

---

## 6. Flow B: asking a question

**Q6.1** Write the steps from "user hits Send" to "answer finished streaming". Number them. (💡 history, rewrite, embed, search with space filter, prompt, Gemini, stream, save)

**Your answer:**

1. The user hits Send in a space → `POST /spaces/:spaceId/chat`.
2. Express checks the JWT and that the user owns the space.
3. It checks the user's daily limit (count of today's messages). If they're over it → **429** "Daily limit reached".
4. It loads the last **2 Q&A pairs of this space** from `messages`.
5. **Rewrite** (only if there's history): Gemma turns the follow-up into a standalone question. The first message skips this step.
6. **Embed** the final (rewritten) question with the local model, using bge's query prefix.
7. **Search** with pgvector: the top 5 chunks `WHERE space_id = $1 ORDER BY embedding <=> $2 LIMIT 5`.
8. **Build the prompt:**
   - the system instruction (base rules plus the space's instructions)
   - the recent history
   - the numbered chunks, each with its file name and page
   - the question
9. **Call Flash Lite** with streaming. If its daily quota is used up, Gemma answers with a smaller prompt (Q9.2).
10. **Stream** the answer to the browser over SSE as it's being written.
11. When it's done, send the sources (file + page) as the last event, then save the question, answer and sources in `messages`.

**Q6.2** How many past messages do you send to the LLM, and why not all of them?

**Your answer:**
The last **2 Q&A pairs (4 messages)** plus the new question. Not all of them, because:

- **Tokens and cost:** every old message is sent again with every new one, and Gemma allows only 16K tokens per minute.
- **Quality:** old topics can pull the answer off course.
- Each question gets **fresh chunks** from its own search, so old chunks are never re-sent.

Trade-off: anything said more than 2 Q&A pairs ago is forgotten. That's acceptable for the MVP.

**Q6.3** What does the per-space instruction (e.g. insurance vs manual) change, and where in the prompt does it go?

**Your answer:**
It changes **how the answer is written** (format, tone, what to point out), not what gets searched.

- **Where it comes from:** it's set when the space is created, either as a preset type (insurance, manual, general) or in a free-text box.
- **Where it goes:** into the **system instruction of the answer call**, after the base rules (use only the context, cite sources, say "I don't know"). It can't override those rules, and the rewrite call doesn't use it.
- **Example (insurance):** "Start with Yes / No / It depends, quote the clause, and list any exclusions."

**Q6.4** How many chunks (top-k) do you retrieve? A space with 2 policies: how do you avoid all k chunks coming from just one of them? (💡 it's OK to answer "later")

**Your answer:**
The **top 5** chunks (the token estimate in section 3 assumes 5).

With two policies, all 5 could come from one of them. **Later**, not in the MVP: when a question names or compares several documents, search each document separately (e.g. top 3 per document).

---

## 7. Data model

The diagram is in `dataModel.drawio`. These answers are what it should show.

**Q7.1** List the tables, their columns, and their types. (💡 users, spaces, documents, chunks, messages/conversations?)

**Your answer:**

```
users
  id              uuid PK
  email           text UNIQUE NOT NULL      (used to log in)
  username        text UNIQUE               (display name)
  password_hash   text NOT NULL             (bcrypt)
  first_name      text
  last_name       text
  created_at      timestamptz

spaces
  id              uuid PK
  user_id         uuid FK → users
  name            text NOT NULL
  type            text                      ('insurance' | 'manual' | 'general')
  instructions    text NULL                 (free-text instructions, optional)
  created_at      timestamptz

documents
  id              uuid PK
  space_id        uuid FK → spaces
  user_id         uuid FK → users           (copy of the space's owner, for quick owner checks and limits)
  file_name       text NOT NULL
  source_type     text                      ('pdf' | 'text')
  storage_path    text NOT NULL             (where the file is in Supabase Storage)
  page_count      int NULL
  status          text DEFAULT 'pending'    ('pending' | 'processing' | 'ready' | 'failed')
  error_message   text NULL
  attempts        int DEFAULT 0             (processing retries, see Q10.2)
  created_at      timestamptz
  updated_at      timestamptz

chunks                                      (one row per chunk)
  id              bigserial PK
  document_id     uuid FK → documents
  space_id        uuid FK → spaces          (copied from the document, so search can filter without a join)
  chunk_index     int                       (position in the document: 0, 1, 2…)
  page            int NULL                  (NULL for pasted text)
  text            text NOT NULL             (what the LLM reads)
  embedding       vector(384) NOT NULL      (what the search compares)

document_events                             (status history: one row per change)
  id              bigserial PK
  document_id     uuid FK → documents
  status          text                      ('pending' | 'processing' | 'ready' | 'failed')
  message         text NULL                 (e.g. the error reason)
  created_at      timestamptz

messages
  id              bigserial PK
  space_id        uuid FK → spaces          (chat history is per space)
  user_id         uuid FK → users           (for the daily-limit count)
  question        text NOT NULL
  answer          text NOT NULL
  sources         jsonb                     ([{ fileName, page }]: a copy, so it still works after a document is deleted)
  created_at      timestamptz
```

Indexes:

- `chunks`: HNSW on `embedding` (`vector_cosine_ops`), plus one on `space_id`
- `messages`: `(space_id, created_at)` and `(user_id, created_at)`
- `documents`: `(status)`, for the worker
- `document_events`: `(document_id, created_at)`

Status is split in two:

- `documents.status` holds the **current** status, which the worker and the UI read.
- `document_events` keeps the **history** (when it started, when it finished or failed), which is useful for debugging and for showing how long processing took.

**Q7.2** Draw the relationships (one-to-many) between the tables.

**Your answer:**

```
users 1 ──< spaces 1 ──< documents 1 ──< chunks
  │            │              │
  │            │              └──< document_events
  │            └──< messages
  ├───────────────< messages
  └───────────────< documents
```

`chunks.space_id` and `documents.user_id` are copies (of the document's space and the space's owner). They never change, because documents don't move between spaces and spaces don't change owner, so there's nothing to keep in sync.

**Q7.3** What happens to the chunks when a document is deleted? And to the documents when a space is deleted? (💡 `ON DELETE CASCADE`)

**Your answer:**
Every foreign key uses `ON DELETE CASCADE`:

- Deleting a **document** deletes its chunks and its status history.
- Deleting a **space** deletes its documents, their chunks, and the space's messages.
- Deleting a **user** deletes everything they own.

The files in Supabase Storage aren't in the database, so a cascade can't reach them. **Express deletes them from Storage itself**, in the same delete request.

**Q7.4** Which column does `documents.status` need, and what values can it have? What does each value mean?

**Your answer:**

| Value | Meaning |
|---|---|
| `pending` | Uploaded and waiting for the worker |
| `processing` | The worker is extracting, chunking and embedding it |
| `ready` | Its chunks are saved and searchable |
| `failed` | It couldn't be processed; `error_message` says why (scanned PDF, too many pages…) |

This column is also the **job queue**: the worker takes the oldest `pending` document, and on startup it re-queues documents stuck in `processing` (Q10.2).

Every status change does three things: it updates `documents.status`, adds a row to `document_events`, and sends an SSE event to the browser (Q5.3).

**Q7.5** Every chunk must store something for citations. What? (💡 two things v0 didn't have)

**Your answer:**

1. **`page`**: the page the chunk starts on, for "file + page" citations.
2. **`space_id`**: so the search only looks at this space's documents.

The chunk also keeps its `text` (a vector can't be turned back into text) and its `document_id`, which leads to `file_name`.

---

## 8. API endpoints (Express)

Fill in the table. 💡 REST style: nouns in the URL, verbs as HTTP methods.

| Method | Path | What it does | Request body | Response |
| ------ | ---- | ------------ | ------------ | -------- |
| POST | /auth/signup | Create an account | `{ email, password, firstName, lastName }` | 201 `{ user }` + JWT cookie |
| POST | /auth/login | Log in | `{ email, password }` | 200 `{ user }` + JWT cookie |
| POST | /auth/logout | Log out (clear the cookie) | – | 204 |
| GET | /me | The logged-in user | – | `{ user }` |
| GET | /spaces | List my spaces | – | `[{ id, name, type }]` |
| POST | /spaces | Create a space | `{ name, type, instructions? }` | 201 `{ space }` |
| PATCH | /spaces/:spaceId | Rename it or change its instructions | `{ name?, instructions? }` | `{ space }` |
| DELETE | /spaces/:spaceId | Delete it (cascade + Storage files) | – | 204 |
| GET | /spaces/:spaceId/documents | List documents with their status | – | `[{ id, fileName, status }]` |
| POST | /spaces/:spaceId/documents | Upload a PDF (multipart) or paste text (JSON) | file, or `{ title, text }` | **202** `{ documentId, status: 'pending' }` |
| GET | /spaces/:spaceId/documents/events | Live status updates for the space's documents | – | SSE stream |
| GET | /documents/:documentId | One document's current status (fallback) | – | `{ id, status, errorMessage }` |
| GET | /documents/:documentId/file | Download the original file | – | A short-lived Storage link |
| DELETE | /documents/:documentId | Delete the document, its chunks and its file | – | 204 |
| GET | /spaces/:spaceId/messages | Chat history | – | `[{ question, answer, sources, createdAt }]` |
| POST | /spaces/:spaceId/chat | Ask a question (streams the answer) | `{ question }` | SSE stream |

**Q8.1** Which endpoint streams, and how? (💡 SSE)

**Your answer:**
Two endpoints stream. Both reply with `Content-Type: text/event-stream` and keep the connection open.

**1. Document status:** `GET /spaces/:spaceId/documents/events` (details in Q5.3):

```
event: status    data: { "documentId": "…", "status": "processing" }
event: status    data: { "documentId": "…", "status": "ready" }
event: status    data: { "documentId": "…", "status": "failed", "error": "Scanned PDF…" }
: keep-alive                                 (a comment every ~25 s)
```

**2. Chat answers:** `POST /spaces/:spaceId/chat` writes events as Gemini produces the answer:

```
event: token     data: "Yes, dental"        (repeated as the text arrives)
event: sources   data: [{ "fileName": "health.pdf", "page": 12 }]
event: done
event: error     data: "…"                  (only if something fails)
```

Gotcha: the browser's built-in `EventSource` only supports GET requests. Since this is a POST, the frontend uses `fetch()` and reads the response body as a stream.

---

## 9. Limits and protection

**Q9.1** How do you stop one user from using the whole 500/day Gemini quota?

**Your answer:**
A hard **daily limit per user** (e.g. 15 questions a day).

- Before answering, Express counts the user's messages from today in `messages`. The `(user_id, created_at)` index makes that quick, so no extra table is needed.
- Over the limit → **429** "You've used today's 15 questions. Try again tomorrow."
- 30 active users × 15 = 450 Flash Lite calls at most, which fits in 500.

**Q9.2** What happens when the daily Gemini quota runs out? (💡 Gemma 4 31B fallback, or a friendly message)

**Your answer:**

1. Flash Lite returns **429** (daily quota used up) → switch to **Gemma** with a smaller prompt: the last Q&A pair and 3 chunks.
2. Gemma's per-minute limit is full → **wait and retry** (2 s, 4 s, 8 s) while the user sees "Busy, one moment…".
3. Still failing → a friendly message: "Daily limit reached, try again tomorrow." (Optional: let the user paste their own Gemini key.)

**Q9.3** Upload limits: max file size, max pages, max documents per space? What do you reject?

**Your answer:**
Limit what actually fills the database, which is **the amount of text**, not the file size. (1 MB was the *average* in our numbers, not a limit. Real policy PDFs are often 1–5 MB because of fonts and logos.)

| Limit | Value | Why |
|---|---|---|
| File type | PDF only (or pasted text) | MVP scope |
| File size | ≤ 10 MB | Real policies fit; keeps uploads quick |
| Length | ≤ 100 pages, or ~300,000 characters for pasted text | Controls the number of chunks |
| Documents | ≤ 5 per user | Keeps the database near the ~277 MB estimate |
| Chunks | ≤ 1,000 per user | Worst case 100 users × 1,000 × 4 KB = 400 MB, still under 500 MB |

Rejected:

- **Before upload:** other file types, files over the size limit, empty pasted text, users already at their document limit.
- **During processing** (status `failed` with a reason): scanned PDFs, password-protected PDFs, too many pages.

**Q9.4** Auth: how does the backend know which user is calling, and stop them reading someone else's space?

**Your answer:**
**JWT, checked on every request.**

- At login, Express signs a JWT that holds the `userId`. It's sent in an **httpOnly cookie**, which JavaScript can't read, so it's safer against XSS.
- A middleware checks the token on every route except signup and login, and sets `req.userId`.
- **Every query filters by owner:**
  - spaces: `WHERE id = $1 AND user_id = $2`
  - documents and messages: checked through their space
- Not found or not yours → **404**, so the API doesn't reveal that the space exists.
- Passwords are stored as **bcrypt hashes**, never as plain text.

Gotcha: the frontend (Vercel) and the backend (EC2) are on different domains. The cookie then needs `SameSite=None; Secure`, and CORS needs `credentials: true`.

---

## 10. Failure cases

For each one, say what the user sees and what the system does.

**Q10.1** The PDF is a scan (no text comes out).

**Your answer:**

- **The user sees:** the status "Failed: this looks like a scanned PDF. Only PDFs with selectable text are supported."
- **The system:** after extraction, it checks whether there's almost no text (e.g. under 50 characters per page on average). If so, it stops before embedding, sets `failed` with that message, and saves no chunks.

**Q10.2** The server restarts halfway through processing a document.

**Your answer:**

- **The user sees:** "Processing" for a bit longer, then "Ready".
- **The system:** nothing is lost, because the status is saved in the database. On startup, the worker:
  1. finds documents stuck in `processing`
  2. deletes any chunks they left behind
  3. sets them back to `pending`
  4. processes them again

  Chunks are inserted in one transaction, so a crash leaves either all of a document's chunks or none. After 3 failed attempts (`attempts` column), the document is set to `failed`.

**Q10.3** Gemini times out or returns an error mid-answer.

**Your answer:**

- **The user sees:** "Something went wrong, please try again" with a Retry button. Any partial answer is marked as incomplete.
- **The system:**
  - **429 (rate limit):** retry with backoff, then fall back to Gemma (Q9.2).
  - **Timeout or server error before any text arrived:** retry once.
  - **Error mid-stream:** send `event: error`. Don't save the half answer as a normal message, and don't count it toward the daily limit.

**Q10.4** Search finds nothing relevant to the question.

**Your answer:**

- **The user sees:** "I couldn't find this in your documents. Try rephrasing, or check that the right document is uploaded." No sources are shown.
- **The system:** the search **always returns the top 5 chunks**, even when none of them are relevant. It never reports "nothing found". The **LLM** decides, following the rule "if the context doesn't contain the answer, say I don't know".

---

## 11. If it grows (written, not built)

**Q11.1** If you had 10,000 users, what breaks first, second, and third?

**Your answer:**
With 10,000 users (about 3,000 active a day), in this order:

1. **The LLM quota:** 3,000 × 10 = **30,000 messages a day** against 500 Flash Lite calls. It's already tight at 100 users.
2. **Storage:**
   - Database: 10,000 × 5 docs × 139 chunks × 4 KB ≈ **28 GB**, against 500 MB.
   - Files: 50,000 × 1 MB = **50 GB**, against 1 GB.
3. **Server CPU and RAM:** uploads are embedded in the same process that serves chat, so a burst of uploads slows everyone's answers. A t3.micro also has only 1 GB of RAM.

Plain HTTP traffic isn't the bottleneck. The busiest minute would be about 500 messages (≈ 8 per second), which one Node server handles easily.

**Q11.2** For each one, what would you change?

**Your answer:**

1. **LLM:** a paid tier, billed per token. Maybe cache answers to questions that get asked often.
2. **Storage:**
   - a paid Supabase plan
   - smaller vectors (pgvector's `halfvec` halves their size)
   - files on S3 or paid storage
3. **Server:**
   - Move ingestion into **separate worker processes** with a real queue (e.g. BullMQ + Redis), so uploads never slow down chat.
   - Then run **several API servers behind a load balancer**, as in `design.drawio`. The SSE status updates then need **Redis pub/sub**: the worker publishes each status change, and whichever server holds the user's connection forwards it.
   - Add **read copies of the database** once reads dominate. Watch out: copies lag behind the main database, so a new document might not be searchable right away.

---

## 12. Open decisions

**Q12.1** Auth: Supabase Auth, or your own (email + password with JWT)? Pros and cons?

**Your answer:**
**Our own JWT, for now.**

| | Own JWT (chosen) | Supabase Auth |
|---|---|---|
| Pros | You learn how auth works (hashing, tokens, middleware); no extra service | Ready-made: email verification, password reset, Google login; secure by default |
| Cons | Security is on us: bcrypt, token expiry. No password reset or email verification in the MVP | Another service to learn, and it hides how auth works |

**Q12.2** Hosting: where do Next.js and Express run for free? (💡 the embedding model needs ~150–300 MB of RAM)

**Your answer:**

| Part | Where | Notes |
|---|---|---|
| Next.js | **Vercel** (free) | Made by the Next.js team. Doesn't sleep when idle, unlike Render's free tier |
| Express + worker + embedding model | **AWS EC2 t3.micro** (1 GB RAM) | Add a 1–2 GB swap file and set CPU credits to "standard". New accounts: free plan lasts up to 6 months or until the credits run out |
| Database + files | **Supabase** (free) | Pauses after a week without activity |
| Backup plan | A **demo video** in the README | If hosting gets hard or the credits run out |

**Q12.3** Talk to Postgres with the plain `pg` library (raw SQL), or with an ORM? Why?

**Your answer:**
**Prisma**, because it's popular, typed, and handles migrations. That covers the normal reads and writes (users, spaces, documents, messages).

**The catch:** Prisma doesn't support pgvector's `vector` type natively (the column shows up as `Unsupported("vector(384)")`). So inserting chunks and the vector search have to be **raw SQL** (`$executeRaw` / `$queryRaw`).

**The alternative:** Drizzle supports `vector` columns and has a `cosineDistance` helper.

**Still to decide:** Prisma + raw SQL for vectors, or Drizzle.
