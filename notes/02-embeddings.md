# 2. Embeddings and Vectors

## In one line

**An embedding model reads a piece of text and turns its *meaning* into a list of numbers (a "vector"). Texts with similar meaning get similar numbers, so we can search by meaning instead of by exact words.**

## Simple definitions

| Word | Meaning |
|---|---|
| **Embedding model** | A small AI model whose only job is to turn text into numbers that describe its meaning. We use `Xenova/bge-small-en-v1.5`, which runs on our own computer. |
| **Vector** (or **embedding**) | The list of numbers the model gives back for one text. Ours always has **384** numbers. |
| **Dimension** | One position in the vector, like one question on a questionnaire. Our model has **384 dimensions**. |
| **Parameters** (or **weights**) | The model's internal settings, tuned once during training. They decide *how* it answers. bge-small has about 33 million. (Not the same as dimensions.) |
| **Token** | A word or piece of a word. The model reads tokens, not letters. |
| **Similarity score** | A number saying how close two vectors are. Higher means more similar meaning. |
| **Dot product** | How we calculate the similarity: multiply matching numbers and add them up. |

## The problem embeddings solve

A computer can't tell that two texts mean the same thing. It only compares characters.

```
Question:  "Can I get my money back?"
Document:  "Refunds are allowed within 30 days."
```

These share **no words**, so a normal search (like Ctrl+F) finds nothing, even though the document is the answer. Embeddings fix this by comparing **meaning**, not words.

## Way 1 to picture it: a map of meaning

Imagine a giant map where sentences with similar meaning are placed close together:

```
      (money stuff)                     (place stuff)
  "Refunds within 30 days"          "Our office is in Pune"
  "Money-back guarantee"            "Visit our headquarters"
  "Pro plan costs $8"
```

Every sentence gets an **address** on this map.

- On Google Maps, an address is **2 numbers** (latitude, longitude).
- On the meaning map, an address is **384 numbers**.

**That address is the vector.** Close addresses mean similar meanings.

## Way 2 to picture it: a questionnaire with 384 questions

The 384 numbers are **not pieces of the text**. They are **384 ratings about the text**. Imagine the model fills in the same questionnaire for every text it reads:

```
Q1:   How much is this about money?        → 0.8
Q2:   How much is this about time?         → 0.6
Q3:   How much is this about a place?      → 0.0
Q4:   Is this a question?                  → 0.1
...
Q384: ...                                  → ...
```

(The real questions don't have human names. The model invented its own during training. But they work like this.)

### Why it's always 384, whatever the text length

The questionnaire always has 384 boxes, so a 3-word text and a 300-word text both get **exactly 384 answers**. 384 is the size of the answer sheet, not the size of the text.

It's like a movie critic who rates every movie on the same criteria: a 5-minute short and a 3-hour film get the same number of scores.

## How the model fills in the answers

A simplified example with only 4 "questions": `[money, time, place, is-a-question]`.

**1. The text is split into tokens.** This is real output from our model:

```
"Can I get my money back?"
→ [CLS] can  i  get  my  money  back  ?  [SEP]

"Refunds are allowed within 30 days of purchase."
→ [CLS] ref ##unds are allowed within 30 days of purchase . [SEP]
```

Common words are one token; rare words are split (`Refunds` → `ref` + `##unds`). `[CLS]` and `[SEP]` are special start and end markers.

**2. Every token has its own answer sheet**, learned during training:

```
"refund" → [0.9, 0.1, 0.0, 0.0]   (very much about money)
"in"     → [0.0, 0.1, 0.2, 0.0]
"days"   → [0.0, 0.9, 0.0, 0.0]   (very much about time)
```

**3. The model blends all the sheets into one sheet** for the whole text:

```
"refund in days" → [0.30, 0.37, 0.07, 0.00]
```

300 words means 300 sheets, still blended into **one** sheet of the same size. That's how the text length disappears.

The real model blends more cleverly than an average: it looks at word order and context, so "money **back**" and "my **back** hurts" come out different. The final summary is taken from the `[CLS]` token, which is what `pooling: "cls"` means in our code.

## Comparing vectors: the dot product

To compare two vectors, multiply the numbers in the same position and add everything up:

```
Question:     [0.8, 0.1, 0.0, 0.9]
Refund chunk: [0.9, 0.5, 0.0, 0.0]

0.8×0.9 + 0.1×0.5 + 0.0×0.0 + 0.9×0.0 = 0.77   ← high: similar meaning
```

```
Question:     [0.8, 0.1, 0.0, 0.9]
Office chunk: [0.0, 0.0, 0.9, 0.0]

0.8×0.0 + 0.1×0.0 + 0.0×0.9 + 0.9×0.0 = 0.00   ← low: nothing in common
```

Both vectors **must have the same length**, which is why the model always gives 384 numbers.

`normalize: true` in our code scales every vector to the same overall size, so the dot product gives a fair score between texts of different lengths. (This score is also called **cosine similarity**.)

### Our real test result

```
Question: "Can I get my money back?"

0.678  Refunds are allowed within 30 days of purchase.   ← highest ✅
0.455  The Pro plan costs $8 per month.
0.431  Our office is in Pune, India.
```

The refund sentence wins, even though it shares no words with the question.

Unrelated sentences score around **0.4**, not 0. Each model has its own score range, so **only the ranking matters**, not the exact number.

## Questions vs documents (the query prefix)

Questions and documents are written differently: a question is short, a document passage is long and informative. Our model (bge) works better when questions get a short label in front:

```
Document: "Refunds are allowed within 30 days..."                        (as is)
Question: "Represent this sentence for searching relevant passages: Can I get my money back?"
```

Other models have similar rules (e.g. `query:` / `passage:`). Always check the model's instructions.

## Important rules

1. **Use the same model for documents and questions.** Different models make different "maps", so their numbers can't be compared.
2. **The model doesn't store or look up anything.** Training happened once, in the past. Now it just reads the text and calculates the numbers.
3. **The vector doesn't contain the text.** That's why we save every chunk's **text together with its vector**: the vector is for searching, the text is for Claude to read.
4. **Long or mixed chunks give blurry vectors.** All of a chunk is squeezed into 384 numbers, so a chunk about one topic gives a clear vector, while a chunk about three topics gives an average that matches nothing well. Past ~512 tokens, the model stops reading completely.

## Shapes: one list in, a list of lists out

We send a **list of texts**, and each text becomes a **list of 384 numbers**, so we get back a list of lists:

```
Send:    [ "Refunds...",  "Our office...",  "The Pro plan..." ]      ← 3 texts

Get:     [
           [0.02, -0.11, 0.08, ... 384 numbers],    ← "Refunds..."
           [-0.24, 0.05, -0.01, ... 384 numbers],   ← "Our office..."
           [0.31, 0.04, -0.07, ... 384 numbers]     ← "The Pro plan..."
         ]
```

Think of it as a spreadsheet: one **row** per text, **384 columns**.

| Code | Type | What it is |
|---|---|---|
| `docVectors` | `number[][]` | the whole spreadsheet (all vectors) |
| `docVectors[0]` | `number[]` | one row: the vector of the first text |
| `docVectors[0][5]` | `number` | one single number |

That's why `embedQuery` ends with `[0]`: it sends one question, gets back a spreadsheet with one row, and takes that row.

## Speed: load the model once

| Action | Time (measured) |
|---|---|
| **Loading** the model (`pipeline(...)`) | ~11 seconds the first time (includes download) |
| **Using** it to embed text | ~0.06 seconds |

Like opening Photoshop (slow) vs applying a filter (fast): open it once, use it many times. In our code, `getExtractor()` loads the model the first time and then keeps reusing it.

The first run downloads the model from Hugging Face. After that it's loaded from a local cache and works offline.

## In our code

[`v0/src/embed.ts`](../v0/src/embed.ts):

- `embedDocuments(texts)` turns many texts into many vectors (`number[][]`).
- `embedQuery(question)` adds the query prefix and turns one question into one vector (`number[]`).

[`v0/src/test-embed.ts`](../v0/src/test-embed.ts) is the similarity test shown above.
