# 1. Chunking

## In one line

**Chunking means cutting long documents into small pieces ("chunks"), so we can later find and send only the pieces that matter.**

## Why we need it

- A document can be dozens of pages. We can't send all of it to the AI with every question.
- Most questions only need **one small part**, e.g. the paragraph about refunds.
- Small pieces can be matched to a question much more precisely than a whole document.

```
One big document                          Chunks
┌─────────────────────────────┐          ┌───────────┐ ┌───────────┐ ┌───────────┐
│ Refunds ... Pricing ...     │  split   │ Refunds   │ │ Pricing   │ │ Office    │
│ Office hours ... Privacy ...│ ───────► │ are ...   │ │ Pro is... │ │ open 9-5  │
└─────────────────────────────┘          └───────────┘ └───────────┘ └───────────┘
```

## Chunk size

**Chunk size** is the maximum length of one chunk. In v0 it is **800 characters**.

- **Too small:** a chunk loses its context (a sentence without the paragraph around it).
- **Too big:** a chunk mixes several topics, so it matches none of them well. Our embedding model also stops reading after about 512 tokens (~2,000 characters).

## Overlap

**Overlap** means the end of one chunk is repeated at the start of the next one. In v0 it is **150 characters**.

```
Text:     A B C D E G H
size 4, overlap 1:

Chunk 1:  A B C D
Chunk 2:        D E G H
                ↑ "D" is in both chunks
```

Each new chunk starts `size - overlap` characters after the previous one. With 800 / 150, that's every **650** characters:

```
Chunk 1: characters    0 –  800
Chunk 2: characters  650 – 1450
Chunk 3: characters 1300 – 2100
```

**Why:** our chunker cuts at a fixed character count, so it can cut a sentence in half:

```
Chunk 3: "...you can get a full refund if you ask within 7"
Chunk 4: "days of your first ever payment..."
```

Neither chunk contains the full fact. With overlap, chunk 4 starts a bit earlier and contains the whole sentence.

**Trade-off:** more overlap means fewer broken sentences, but also more chunks, more duplicate text, and more work. 10–20% of the chunk size is common.

## What we saw in our own chunks

We cut 5 documents into **23 chunks** (800 size, 150 overlap) and read them. Problems we found:

| Problem | Example from our data |
|---|---|
| **Words cut in half** | a chunk ends with `"...vault passw"` |
| **Headings separated from their content** | a chunk ends with `"## How do I share a no"`; the answer is in the next chunk |
| **Mixed topics** | one chunk holds support hours, response times *and* company values |
| **Lost context** | a chunk says `"AI assistant with 2,000 requests per month"` but the heading "Team plan" is in the previous chunk, so the chunk never says which plan it's about |

### Overlap vs lost context

These are two different problems:

- **Overlap** protects the **edges** of a chunk: a sentence cut at the end appears whole in the next chunk.
- **Lost context** is when the chunk doesn't say **what it is about**, because the heading is too far back. Overlap can't fix this.

## How it can be improved (later)

- **Split by headings** (`##`), so each section, e.g. one FAQ question with its answer, becomes one chunk.
- **Add the heading to every chunk**, e.g. `"pricing.md > Team plan: ...2,000 requests..."`, so each chunk says what it's about.

We keep the simple version for now, so we can **measure** how much these improvements help.

## In our code

[`v0/src/chunks.ts`](../v0/src/chunks.ts):

- `loadDocuments(folder)` reads every `.md` file in `docs/`.
- `chunkText(text, size, overlap)` cuts one text into chunks.
- `chunkDocuments(docs, size, overlap)` chunks all documents and gives each chunk an id and source, e.g. `{ id: "faq.md#3", source: "faq.md", text: "..." }`.
