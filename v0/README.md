# v0: RAG from scratch (CLI)

A command-line chatbot that answers questions about a set of company documents, built **from scratch** without RAG frameworks (no LangChain, no vector database), so every step is visible in plain TypeScript.

It answers from the documents only, **cites its sources**, and says **"I don't know"** when the documents don't contain the answer. It costs **nothing to run**: the embedding model runs on your own computer, and the LLM is Google Gemini's free tier.

```
$ npm run ask -- "Can I get a refund on my yearly plan?"

Answer:
Yes. You can get a full refund if you ask within 30 days of the purchase or of a
yearly renewal [2]. After 30 days, yearly plans are not refundable [1, 2, 3].

Sources:
[1] refund-policy.md#1  (score 0.758)
[2] refund-policy.md#0  (score 0.739)
[3] refund-policy.md#2  (score 0.736)
```

```
$ npm run ask -- "Is there a Chrome extension?"

Answer:
I don't know based on the documents.
```

> New to RAG? Read the [main README](../README.md) for the big picture first. The [learning notes](../notes/README.md) explain each step in more depth.

---

## Contents

1. [The data](#1-the-data)
2. [How it works](#2-how-it-works)
3. [Project structure](#3-project-structure)
4. [Phase 1: Ingest (building the index)](#4-phase-1-ingest-building-the-index)
5. [Phase 2: Ask (answering a question)](#5-phase-2-ask-answering-a-question)
6. [Evaluation: measuring how good it is](#6-evaluation-measuring-how-good-it-is)
7. [Design decisions](#7-design-decisions)
8. [Limitations](#8-limitations)
9. [What I learned](#9-what-i-learned)
10. [Running it yourself](#10-running-it-yourself)
11. [What's next: v1](#11-whats-next-v1)

---

## 1. The data

The documents in [`docs/`](docs/) belong to **Quillbyte**, a made-up note-taking app. They are written like the help pages of a real SaaS product:

| File | What it covers |
|---|---|
| `about.md` | Company story, offices, support channels, response times |
| `faq.md` | Devices, offline mode, export/import, security, sharing |
| `pricing.md` | The four plans, prices, discounts, payment methods |
| `refund-policy.md` | Monthly vs yearly refunds, exceptions, how long refunds take |
| `terms-of-service.md` | Age limit, account deletion, data storage, liability |

The company is fictional on purpose: a general LLM can't know these facts, so every correct answer **must** come from retrieval. The documents also contain deliberate traps, such as similar facts in different files (refund rules vs cancellation rules) and numbers that are easy to mix up (7 days, 30 days, 90 days).

---

## 2. How it works

RAG has two phases:

| Phase | When it runs | Command | What it does |
|---|---|---|---|
| **Ingest** | Once, or whenever the docs change | `npm run ingest` | Documents → chunks → vectors → `data/index.json` |
| **Ask** | On every question | `npm run ask -- "..."` | Question → vector → find the closest chunks → LLM writes the answer |

What happens when a question is asked:

![What happens when a user asks a question](../images/answer-flow.svg)

Only step 6 (the LLM) leaves your computer. Everything else (embedding, search, building the prompt) runs locally.

### The tech

| Part | Choice | Why |
|---|---|---|
| Language | TypeScript on Node.js, run with `tsx` | Type safety, no build step |
| Embedding model | [`bge-small-en-v1.5`](https://huggingface.co/BAAI/bge-small-en-v1.5) via [Transformers.js](https://huggingface.co/docs/transformers.js) | Small (33M parameters), runs on a normal laptop, free, no API limits |
| Vector store | A JSON file plus a brute-force search loop | Shows exactly what a vector DB does; fast enough for small data |
| LLM | Gemini 3.5 Flash Lite via `@google/genai` | Free tier (15 requests/minute, 500/day) is plenty for learning |

---

## 3. Project structure

```
v0/
├── docs/                 The 5 Quillbyte documents (the knowledge base)
├── data/index.json       The generated index (git-ignored, rebuilt by `npm run ingest`)
├── src/
│   ├── config.ts         All settings in one place (chunk size, model names, paths)
│   ├── types.ts          Data shapes: Doc, Chunk, IndexedChunk, VectorIndex
│   ├── chunks.ts         Load the documents and split them into chunks
│   ├── embed.ts          Turn text into vectors (the local embedding model)
│   ├── vectorStore.ts    Save/load the index, and search it
│   ├── llm.ts            Build the prompt and call Gemini
│   ├── ingest.ts         Script: load → chunk → embed → save
│   └── ask.ts            Script: load index → embed question → search → answer
└── eval/
    ├── questions.json    21 test questions with expected sources and answers
    └── eval.ts           Script: measures retrieval and answer quality
```

Every file in `src/` except the two scripts is a **module**: it only exports functions and does nothing when imported. `ingest.ts` and `ask.ts` are **scripts**: they call the modules in order. This rule (**modules only export, scripts only run**) means `ask.ts` can import `loadIndex` without accidentally re-running the whole ingestion.

---

## 4. Phase 1: Ingest (building the index)

[`src/ingest.ts`](src/ingest.ts) runs four steps:

```
loadDocuments  →  chunkDocuments  →  embedDocuments  →  saveIndex
  5 files          23 chunks           23 × 384 numbers    data/index.json
```

### Step 1: Load ([`chunks.ts`](src/chunks.ts): `loadDocuments`)

Reads every `.md` file in `docs/`, sorted by name so the output is always in the same order, and returns `{ source: "pricing.md", text: "..." }` for each one.

### Step 2: Chunk ([`chunks.ts`](src/chunks.ts): `chunkText`, `chunkDocuments`)

Each document is cut into pieces of **800 characters**, and each piece **overlaps the previous one by 150 characters**:

```
|------- chunk 0 (0–800) -------|
                      |------- chunk 1 (650–1450) -------|
                                            |------- chunk 2 (1300–2100) -------|
                      ↑ 150 characters shared, so a sentence cut at the edge
                        still appears whole in one of the two chunks
```

Each chunk gets an id like `pricing.md#2` (file name + position), so every answer can be traced back to its source.

**Why chunk at all?** Sending all documents with every question is wasteful and gets worse as the documents grow. Small chunks let us send only the relevant parts, and a small chunk's vector represents one topic more sharply than a whole document's would. See [notes/01-chunking.md](../notes/01-chunking.md).

### Step 3: Embed ([`embed.ts`](src/embed.ts): `embedDocuments`)

The embedding model turns each chunk into a **vector of 384 numbers** that captures its meaning. Texts with similar meanings get similar vectors, even with no words in common ("refund" and "money back" end up close together).

Settings that matter:
- **CLS pooling + normalisation**, as the bge model expects. Normalising makes every vector length 1, so a simple dot product equals cosine similarity.
- **The model is loaded once** and reused (`getExtractor`). The first run downloads it and caches it, so later runs work offline.

See [notes/02-embeddings.md](../notes/02-embeddings.md).

### Step 4: Save ([`vectorStore.ts`](src/vectorStore.ts): `saveIndex`)

Everything is written to `data/index.json`:

```json
{
  "model": "Xenova/bge-small-en-v1.5",
  "chunkSize": 800,
  "chunkOverlap": 150,
  "createdAt": "2026-12-04T...",
  "totalChunks": 23,
  "chunks": [
    { "id": "about.md#0", "source": "about.md", "text": "# About Quillbyte ...", "vector": [0.02, -0.11, ...] }
  ]
}
```

Each chunk keeps **both** its vector (used for searching) and its text (what the LLM reads), because a vector can't be turned back into text. The header records which model and settings built the index, since questions must be embedded with the **same** model.

---

## 5. Phase 2: Ask (answering a question)

[`src/ask.ts`](src/ask.ts) runs five steps:

```
loadIndex  →  embedQuery  →  search (top 3)  →  answerQuestion  →  print answer + sources
```

### Step 1: Embed the question ([`embed.ts`](src/embed.ts): `embedQuery`)

The question goes through the same model, with one difference: bge expects questions to start with the prefix *"Represent this sentence for searching relevant passages: "*. This tells the model "this is a question looking for an answer", which improves matching. Chunks are embedded **without** the prefix.

### Step 2: Search ([`vectorStore.ts`](src/vectorStore.ts): `search`)

```ts
index.chunks
  .map((chunk) => ({ chunk, score: dotProduct(questionVector, chunk.vector) }))
  .sort((a, b) => b.score - a.score)
  .slice(0, k);
```

1. **Score every chunk.** The dot product multiplies matching positions and adds them up: `q[0]×c[0] + q[1]×c[1] + … + q[383]×c[383]`. This gives one number per chunk; higher means closer in meaning.
2. **Sort** from highest to lowest.
3. **Keep the top 3.**

This is **brute-force search**: it compares the question against every chunk. For 23 chunks that's instant. Real vector databases use clever indexes to skip most chunks, which only matters at hundreds of thousands of chunks.

**Search always returns 3 results, even when none of them is relevant.** Real scores from this project:

| Question | Top scores | In the docs? |
|---|---|---|
| Can I get a refund on my yearly plan? | 0.758, 0.739, 0.736 | ✅ yes |
| Is there a Chrome extension? | 0.606, 0.590, 0.567 | ❌ no, but the chunks are *related* (browsers, devices) |
| What is the capital of France? | 0.451, 0.441, 0.415 | ❌ completely off-topic |

A score cutoff (e.g. "below 0.5, don't answer") would catch France but not Chrome. That's why the main protection is the LLM's instructions (next step). See [notes/03-vector-store-and-search.md](../notes/03-vector-store-and-search.md).

### Step 3: Build the prompt and ask the LLM ([`llm.ts`](src/llm.ts): `answerQuestion`)

The 3 chunks are numbered and pasted into the prompt along with the question:

```
System instruction:
  You are a support assistant for Quillbyte.
  Answer the question using ONLY the numbered context passages.
  - After each fact, cite the passage like [1] or [2].
  - If the context does not contain the answer, say "I don't know based on the documents." Do not guess.
  - Keep the answer short and clear.

Message:
  Context:
  [1] (refund-policy.md)
  ...chunk text...

  [2] (refund-policy.md)
  ...chunk text...

  [3] (refund-policy.md)
  ...chunk text...

  Question: Can I get a refund on my yearly plan?
```

Three rules do the heavy lifting:
- **"ONLY the context"** keeps the answer grounded in our documents instead of the model's general knowledge.
- **"Cite like [1]"** makes every fact traceable. `ask.ts` prints which chunk each number refers to.
- **"Say I don't know"** stops guessing. Search can't tell "related" from "actually answers the question", but the LLM can, because it reads the text.

The LLM never sees vectors and never searches anything. It only receives text. `llm.ts` is the only file that knows which LLM provider we use, so switching from Claude to Gemini only meant changing this one file (see [notes/04-answering-with-an-llm.md](../notes/04-answering-with-an-llm.md)).

---

## 6. Evaluation: measuring how good it is

Trying a few questions by hand tells you whether it "seems to work". An evaluation tells you **how well** it works, and whether a change made it better or worse.

[`eval/questions.json`](eval/questions.json) holds 21 questions:
- **18 answerable**, spread across all 5 documents, worded like a real user would ask (e.g. "Can I get my money back if I paid for a whole year?", which never says "refund").
- **3 not answerable** from the docs ("Is there a Chrome extension?", "Who is the CEO?", "Is there a public API?"), to test that the bot refuses instead of guessing.

```json
{
  "question": "Can I get my money back if I paid for a whole year?",
  "expectedSources": ["refund-policy.md"],
  "mustContain": ["30 days"]
}
```

[`eval/eval.ts`](eval/eval.ts) runs two checks:

| Check | What it tests | Needs the LLM? | Command |
|---|---|---|---|
| **Retrieval** | Is a chunk from the expected file in the top 3? | ❌ No: local, free, instant | `npm run eval` |
| **Answer** | Does the answer contain the expected words (e.g. "30 days", or "I don't know" for trick questions)? | ✅ Yes: 21 Gemini calls, about 1.5 minutes | `npm run eval -- --answers` |

The retrieval check is the most important one: if search brings the wrong chunks, no LLM can save the answer. It also runs without any API, so it can be re-run after every change.

### Results (baseline: fixed-size chunks, 800/150)

```
Retrieval: 17/18 (94%)
Answers:   19/21 (90%)
```

All 3 trick questions were correctly answered with "I don't know". The two failures show the system's real weak spots:

**Failure 1: "How much does the Pro plan cost per year?" → "I don't know"**

Retrieval marked this a ✅ because it found `pricing.md`. A closer look at the chunks showed the problem:

```
pricing.md#0  →  "...## Pro plan — $8 per month or $80 per year ..."      ← price here (not retrieved)
pricing.md#1  →  "limited notes - 50 GB of storage ... 14-day trial ..."   ← retrieved, no price
```

The 800-character cut fell right after the Pro plan heading, which separated the price from the features. Search found the features chunk, so the LLM honestly said it didn't know. The "I don't know" rule worked correctly; chunking caused the miss. This also showed a weakness in the eval itself: checking the **file** can pass even when the right **chunk** wasn't found.

**Failure 2: "In which country are my notes stored?" → wrong file**

The answer is in `terms-of-service.md` under *"Where your **data** is stored … Frankfurt, Germany"*. The question says "**notes**", and the FAQ says "notes" everywhere, so search went there. This is a **vocabulary mismatch**: the user's words aren't the document's words.

### Improvements to try (with the baseline ready to compare)

- **Heading-based chunking**: one chunk per `##` section, with the heading added to the top of each chunk ("Quillbyte Pricing and Plans > Pro plan — $8 per month or $80 per year"). This should fix both failures.
- **Hybrid search**: combine vector search with keyword search, which helps when exact words matter.
- **Chunk-level expected answers** in the eval, so "right file, wrong chunk" counts as a miss.

---

## 7. Design decisions

| Decision | Why |
|---|---|
| **No RAG framework** | Frameworks hide the steps. Writing chunking, search and prompting by hand shows what's really happening. |
| **Local embedding model** | Free, private (the documents never leave the machine during indexing), and no rate limits. |
| **JSON file instead of a vector DB** | For a few hundred chunks, a loop is instant and easy to inspect. The JSON file can be opened to see the actual vectors. |
| **Separate `vectorStore.ts`** | Ingest and ask both use it. In v1, only this file changes to use a real database; `ingest.ts` and `ask.ts` won't notice. |
| **Only `llm.ts` knows the LLM provider** | Switching from Claude to Gemini touched one file. The prompt, search and embeddings stayed the same. |
| **All settings in `config.ts`** | Chunk size, models and paths can be changed in one place, which makes experiments easy. |
| **The index stores its own settings** | `index.json` records the model and chunk settings used, so you always know how it was built. |
| **Top 3 chunks** | Enough context for most questions while keeping the prompt small (about 1,000–1,500 tokens). |
| **Eval checks without the LLM by default** | Retrieval can be measured for free and instantly; LLM checks are opt-in (`--answers`) to protect the free quota. |

---

## 8. Limitations

- **No conversation memory.** Every question is independent, so a follow-up like "What about monthly?" doesn't work. (Planned for v1.)
- **Markdown only.** PDFs, Word files and web pages aren't supported yet.
- **Fixed-size chunking** can split related information (see Failure 1).
- **Brute-force search** compares every chunk; fine for thousands of chunks, too slow for millions.
- **The whole index is rebuilt** on every ingest, even if only one document changed.
- **Free-tier privacy:** on Gemini's free tier, prompts may be used by Google to improve its products. That's fine for fictional documents, but a real client's private documents would need a paid tier or a local LLM.

---

## 9. What I learned

- **RAG has no training.** The LLM is unchanged. Our code finds the relevant text and pastes it into the prompt, so the "knowledge" lives in the index, not in the model.
- **There are two different models** with different jobs. The embedding model (small, local) turns text into numbers for searching; the LLM (large, in the cloud) reads text and writes answers. They never talk to each other.
- **Vectors capture meaning, not words.** "Money back" finds the refund policy. But words still matter: "notes" vs "data" sent search to the wrong file.
- **Similarity is just multiplication and addition.** A dot product of two 384-number lists, done 23 times, then a sort. A vector database does the same thing faster.
- **Search always returns something.** The closest chunk can still be irrelevant, so the LLM's "I don't know" rule is the real safety net.
- **Chunking quietly decides the quality.** A cut in the wrong place separated a price from its plan, and the answer failed even though the model and prompt were fine.
- **Measure, don't guess.** A 21-question eval found two failures that manual testing never showed, along with the exact reason for each.
- **Debug with the full text.** A 150-character preview of a chunk once made a correct search result look wrong.
- **Separation of concerns pays off.** Swapping the LLM provider changed one file, and swapping the vector store will too.
- **API keys are not subscriptions.** A chat app subscription doesn't cover API calls; those are billed separately (or free tiers, like Gemini's, can be used).

---

## 10. Running it yourself

**Requirements:** Node.js 20.11 or newer, and a free Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey).

```bash
cd v0
npm install

# Add your API key
cp .env.example .env          # then paste your key after GEMINI_API_KEY=

# Build the index (the first run downloads the embedding model)
npm run ingest
# → Indexed 23 chunks from 5 files

# Ask questions
npm run ask -- "Where is the Quillbyte office?"
npm run ask -- "How do I export my notes?"

# Measure quality
npm run eval                  # retrieval only (free, no API calls)
npm run eval -- --answers     # also checks answers (21 Gemini calls)
```

**Try your own documents:** put `.md` files in `docs/`, change the company name in the prompt in [`src/llm.ts`](src/llm.ts), and run `npm run ingest` again.

**Try other settings:** change `CHUNK_SIZE`, `CHUNK_OVERLAP` or `LLM_MODEL` in [`src/config.ts`](src/config.ts), re-ingest, and run the eval to see the effect.

---

## 11. What's next: v1

v0 proves the RAG pipeline works. v1 turns it into a **document-to-chatbot platform**:

| v1 feature | What it adds |
|---|---|
| **Web UI** | Upload documents and chat in the browser instead of the terminal |
| **File uploads (PDF and more)** | Extract text from real-world files, not just Markdown |
| **A real vector database** | Replaces `vectorStore.ts`; the rest of the pipeline stays the same |
| **Conversation memory** | Follow-up questions ("What about monthly?") get rewritten into full questions before searching |
| **Collections per user** | Each user or bot searches only its own documents |
| **Better chunking** | Heading-based chunks, checked against the v0 eval baseline |
