# 3. Vector Store and Search

## In one line

**The vector store saves every chunk together with its vector, and search finds the chunks whose vectors are closest to the question's vector.**

## Simple definitions

| Word | Meaning |
|---|---|
| **Index** | Everything ingest produced: all chunks, each with its text and its vector, plus some info about how they were made. Ours is the file `data/index.json`. |
| **Vector store** (or **vector database**) | The place where the index is kept, and the code that saves, loads and searches it. In v0 that's a JSON file plus [`vectorStore.ts`](../v0/src/vectorStore.ts). |
| **Ingest** | The one-time job that builds the index: load docs → chunk → embed → save. |
| **Top k** | The k best matches. We use k = 3. |
| **Brute-force search** | Comparing the question with *every* chunk, one by one. Simple and fine for small data. |

## What's inside `index.json`

```json
{
  "model": "Xenova/bge-small-en-v1.5",
  "chunkSize": 800,
  "chunkOverlap": 150,
  "createdAt": "2026-12-04T...",
  "totalChunks": 23,
  "chunks": [
    { "id": "about.md#0", "source": "about.md", "text": "# About Quillbyte ...", "vector": [0.02, -0.11, ...] },
    { "id": "about.md#1", "source": "about.md", "text": "...", "vector": [-0.04, 0.07, ...] }
  ]
}
```

- **`vector`** is used for **searching**.
- **`text`** is what the **LLM reads** later. (A vector can't be turned back into text, so we must keep both.)
- **`model`** is saved so we remember which embedding model made the vectors. Questions must use the same model.

## Why a separate `vectorStore.ts` file

Think of a restaurant kitchen:

| File | Kitchen role |
|---|---|
| `chunks.ts` | Prep cook: cuts the text |
| `embed.ts` | Spice expert: turns text into numbers |
| `vectorStore.ts` | **Store room**: puts things on shelves, takes them out, finds things |
| `ingest.ts` | Recipe 1: "cut, season, store it" |
| `ask.ts` | Recipe 2: "find me the refund stuff, then answer" |

The recipes don't do the work themselves. They call the workers in order. Two reasons this matters:

1. **Both recipes need the store room.** `ingest.ts` saves the index and `ask.ts` loads it. If saving and loading lived inside `ingest.ts`, importing them from `ask.ts` would re-run the whole ingestion. (Rule: **modules only export, scripts only run.**)
2. **Easy upgrade later.** In v1 the JSON file becomes a real vector database. Only `vectorStore.ts` changes. `ingest.ts` and `ask.ts` keep calling `saveIndex()` and `search()` and never notice.

## How search works

**Step 1: score every chunk.** For each chunk, take the dot product of the question's vector and the chunk's vector. That's **one number per chunk**.

```
question: [q1, q2, ... q384]
chunk:    [c1, c2, ... c384]
score   = q1×c1 + q2×c2 + ... + q384×c384
```

**Step 2: sort** the scores from highest to lowest.

**Step 3: keep the top 3.**

```
23 chunks → 23 scores → sort → top 3
```

### Why we only multiply matching positions

Each position means the **same thing** in every vector, like question 1 on the questionnaire from [the embeddings note](02-embeddings.md):

```
              Q1 money   Q2 time   Q3 place
question:       0.8        0.1       0.0
chunk:          0.9        0.5       0.0
```

- `question[0] × chunk[0]` asks: "Are **both** about money?" That's useful.
- `question[0] × chunk[2]` asks: "Is the question about money and the chunk about a place?" That's meaningless.

Like comparing two movie reviews: acting score with acting score, music with music, never acting with music.

## Search always returns something

`search()` returns the **closest** 3 chunks, but the closest can still be far off. These are real results from our data:

| Question | Top 3 scores | Answer in the docs? |
|---|---|---|
| Can I get a refund on my yearly plan? | 0.758, 0.739, 0.736 (all refund-policy) | ✅ yes |
| Is there a Chrome extension? | 0.606, 0.590, 0.567 (faq, about) | ❌ no, but the chunks are *related* (browsers, devices) |
| What is the capital of France? | 0.451, 0.441, 0.415 | ❌ off-topic |

There are two ways to protect against bad matches:

- **Score cutoff:** if the best score is very low (e.g. below ~0.5), answer "I don't know" without asking the LLM. This catches France, but **not** the Chrome question, which scores 0.6 because its chunks are related. The right cutoff depends on the model and should be chosen by measuring.
- **The LLM's instructions** (next note): "if the context doesn't contain the answer, say you don't know." The LLM actually **reads** the chunks, so it can tell "works in any browser" apart from "has a Chrome extension."

## Things we noticed

- **Printing only part of a chunk can fool you.** When we searched "Where is the office?", the first 150 characters of the top chunk were about the company intro. The office info was at the **end** of that chunk, and the full address was in the next one. The search was right; the preview was misleading.
- **Mixed chunks add noise.** That top chunk held intro + story + offices. Splitting chunks by headings would make "Offices" one clean chunk. We'll measure whether that helps in the evaluation step.

## Brute force vs a real vector database

| | Our v0 (JSON + loop) | Real vector DB (v1) |
|---|---|---|
| How it searches | Compares with every chunk | Uses a smart index to skip most chunks |
| Good for | Hundreds to a few thousand chunks | Millions of chunks |
| Speed for our 23 chunks | Instant | Instant |
| Setup | None | Install or host a database |

For learning and small projects, brute force is perfectly fine, and it shows exactly what a vector DB does under the hood.

## In our code

[`v0/src/vectorStore.ts`](../v0/src/vectorStore.ts):

- `saveIndex(index, filePath)` writes the index to a JSON file and creates the folder if needed.
- `loadIndex(filePath)` reads it back.
- `search(index, questionVector, k)` scores every chunk, sorts, and returns the top k as `{ chunk, score }`.

[`v0/src/ingest.ts`](../v0/src/ingest.ts) builds the index (`npm run ingest`). [`v0/src/ask.ts`](../v0/src/ask.ts) loads it and searches (`npm run ask -- "your question"`).
