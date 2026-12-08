# RAG Explained Simply

**RAG** stands for **Retrieval-Augmented Generation**.

In one sentence: **before the AI answers a question, we find the relevant pieces of *our own* documents and hand them to it, so it answers from our information instead of guessing.**

> 📒 This page gives the big picture. For deeper explanations of each step (chunking, embeddings, vectors…), see the [learning notes](notes/README.md).
>
> 🛠️ To see it built from scratch in TypeScript, with an evaluation, see [v0: RAG from scratch](v0/README.md).

---

## 1. The problem

AI models like Claude or ChatGPT have read a huge amount of public text, so they handle general questions well:

- "Explain photosynthesis" ✅
- "Write a Python function to sort a list" ✅

They know nothing about **your** private or niche information:

- "What is *our company's* refund policy?" ❌
- "Which of *our* plans fits a budget of $50/month?" ❌
- "What does clause 7 of *our* terms and conditions say?" ❌

The model was never shown these documents. Asked anyway, it may say "I don't know", or worse, it may **make up** a confident but wrong answer. This is called a **hallucination**.

### Why not just train the model on our documents?

You could, but it is:

- **Expensive.** Training or fine-tuning needs a lot of compute and expertise.
- **Slow to update.** Every policy change means training again.
- **Hard to manage.** You also have to host and run your own model.

RAG solves this without any training.

---

## 2. The idea: an open-book exam

> Think of the AI as a **very smart student** taking an **open-book exam**.
>
> The student has never seen your company's handbook. For each question, an assistant quickly finds the **3 most relevant pages** and puts them on the desk. The student reads those pages and writes the answer.
>
> After the question is answered, the pages are taken away. The student remembers nothing.

In this analogy:

| In the exam | In RAG |
|---|---|
| The smart student | The **LLM** (e.g. Claude) |
| The handbook | **Your documents** |
| The assistant who finds pages | **Your code** plus a **vector database** |
| The pages on the desk | The **retrieved chunks** placed in the prompt |

**Key point:** the model is **not trained** on your data and **does not store** it. It only reads what you give it for each question.

---

## 3. The big picture

![RAG pipeline: indexing and answering](images/rag-pipeline.svg)

RAG has **two phases**:

1. **Indexing**, done once ahead of time: prepare your documents so they can be searched.
2. **Answering**, done on every question: find the relevant pieces and let the LLM answer.

Each phase is explained step by step below.

---

## 4. Phase 1: Indexing (preparing your documents)

```
Documents  →  split into chunks  →  embedding model  →  vectors  →  save in vector database
```

### Step 1: Load the documents
Gather what the AI should know: policies, PDFs, FAQs, web pages, manuals.

### Step 2: Split into chunks
A **chunk** is just a small piece of text, usually a paragraph or a few hundred words.

Why split?
- A 50-page PDF is too big to send with every question.
- You want to send **only the relevant part**, e.g. the paragraph about refunds.
- Small pieces are easier to match precisely to a question.

```
Big document:
┌─────────────────────────────────────────────┐
│ Refund Policy ... Pricing ... Office hours  │
│ ... Privacy ... Shipping ... Support ...    │
└─────────────────────────────────────────────┘
                    │ split
                    ▼
┌──────────────┐ ┌──────────────┐ ┌──────────────┐
│ Chunk 1:     │ │ Chunk 2:     │ │ Chunk 3:     │
│ Refunds are  │ │ Premium plan │ │ Office is    │
│ allowed ...  │ │ costs $20... │ │ open 9-5 ... │
└──────────────┘ └──────────────┘ └──────────────┘
```

> **Tip:** chunks often **overlap** a little (e.g. each chunk repeats the last couple of lines of the previous one), so a sentence cut in half still appears complete in at least one chunk.

### Step 3: Turn each chunk into a vector (embedding)
An **embedding model** is a special, small AI model with one job: turn text into a **list of numbers**, called a **vector** or **embedding**.

```
"Refunds are allowed within 30 days"      →  [0.021, -0.113, 0.087, ...]
"You can get your money back in a month"  →  [0.019, -0.109, 0.091, ...]   ← very similar numbers!
"Our office is in Berlin"                 →  [-0.240, 0.056, -0.012, ...]  ← very different
```

The magic is that **texts with similar meaning get similar numbers**, even when they use completely different words. "Refund" and "money back" share no words but end up close together.

You can picture every vector as a **dot on a map**, where related ideas sit near each other:

![Vector space: similar meanings are close together](images/vector-space.svg)

### Step 4: Store in a vector database
Save each chunk's **vector together with its original text** in a **vector database**: a database built to quickly find "which vectors are closest to this one?"

| Vector (used for searching) | Original text (what the LLM will read) |
|---|---|
| `[0.021, -0.113, ...]` | "Refunds are allowed within 30 days..." |
| `[0.310, 0.044, ...]` | "Premium plan costs $20/month..." |
| `[-0.240, 0.056, ...]` | "Our office is in Berlin..." |

Indexing is done. You only redo it for documents that are added or changed.

---

## 5. Phase 2: Answering a question

This is where the **R**, **A** and **G** of RAG happen.

### Step 1: Embed the question
The user's question goes through **the same embedding model**:

```
"Can I get my money back?"  →  [0.020, -0.110, 0.089, ...]
```

> ⚠️ You must use the **same** embedding model for documents and questions. Different models produce numbers that can't be compared.

### Step 2: Retrieve (the "R")
Ask the vector database: *"Which stored vectors are closest to this question's vector?"*

It returns the top few matches (usually 3–5), along with their original text:

```
Score 0.91  →  "Refunds are allowed within 30 days of purchase..."   ✅ relevant
Score 0.84  →  "Money-back guarantee applies to annual plans..."      ✅ relevant
Score 0.12  →  "Our office is in Berlin..."                           ❌ ignored
```

The score is usually **cosine similarity**: close to 1 means very similar meaning, close to 0 means unrelated.

### Step 3: Augment (the "A")
Your code builds a prompt that contains **the retrieved text plus the question**:

```
You are a helpful support assistant.
Answer using ONLY the context below. If the answer is not in the context, say you don't know.

Context:
[1] Refunds are allowed within 30 days of purchase...
[2] Money-back guarantee applies to annual plans...

Question: Can I get my money back?
```

### Step 4: Generate (the "G")
That prompt is sent to the LLM (e.g. Claude). It reads the context and writes the answer:

> "Yes. You can get a refund within 30 days of purchase. If you're on an annual plan, the money-back guarantee also applies. [1][2]"

The answer is based on **your** documents and can even point to which chunk it came from.

---

## 6. Who does what?

This part often confuses beginners, so here it is spelled out:

| Task | Done by |
|---|---|
| Splitting documents into chunks | **Your code** (simple text processing) |
| Turning text into vectors | **Embedding model** |
| Storing and searching vectors | **Vector database** |
| Building the prompt | **Your code** |
| Reading the prompt and writing the answer | **LLM** (e.g. Claude) |

The LLM's only job is the very last step: **read and answer.** It never searches the database itself.

---

## 7. Common misunderstandings

| ❌ Myth | ✅ Reality |
|---|---|
| "RAG trains the model on my data." | No training happens. The model is unchanged. |
| "The model stores my documents." | The model stores nothing. Your **vector database** stores them. |
| "The model looks things up in the database." | **Your code** looks things up and pastes the results into the prompt. |
| "The model remembers previous questions." | Each request is independent. Context is sent fresh every time. |
| "My data never leaves my servers." | If you use a hosted LLM API, the retrieved chunks **are sent** to the provider with each question. Use providers with clear data policies, or run a local model if that matters. |

---

## 8. Why use RAG?

- 💰 **Cheap:** no training, just use an existing model.
- 🔄 **Always up to date:** change a document, re-index it, and the next answer uses the new version.
- 🎯 **Fewer made-up answers:** the model answers from real text instead of guessing.
- 📎 **Can show sources:** answers can cite the exact document or section they came from.
- 🔐 **Control:** you decide which documents each user is allowed to retrieve.

## 9. Limitations to keep in mind

- **Bad retrieval means a bad answer.** If the search finds the wrong chunks, the LLM can't fix it.
- **Chunking matters.** Chunks that are too small lose context, and chunks that are too big add noise.
- **Limited space:** only so much text fits in one prompt, so you have to pick the best chunks.
- **It's not "learning":** the model doesn't get smarter about your company over time. It just reads what you give it each time.

---

## 10. RAG vs fine-tuning

| | **RAG** | **Fine-tuning** |
|---|---|---|
| What it does | Gives the model information **at question time** | Changes the model's **internal weights** through training |
| Cost | Low | High |
| Updating knowledge | Edit the documents | Train again |
| Shows sources | Yes | No |
| Best for | **Facts and knowledge** (policies, docs, FAQs) | **Style and behaviour** (tone, format, specialised tasks) |

Rule of thumb: **if you want the model to *know* something, use RAG. If you want it to *behave* differently, consider fine-tuning.**

---

## 11. Glossary

| Term | Meaning |
|---|---|
| **LLM** | Large Language Model, the AI that writes answers (e.g. Claude) |
| **Chunk** | A small piece of a document |
| **Embedding / Vector** | A list of numbers that represents the meaning of a text |
| **Embedding model** | A model that turns text into vectors |
| **Vector database** | A database that stores vectors and quickly finds the closest ones |
| **Cosine similarity** | A score (roughly 0 to 1) for how similar two vectors are |
| **Retrieval** | Finding the most relevant chunks for a question |
| **Context** | The retrieved text placed in the prompt |
| **Hallucination** | When an AI confidently makes something up |

---

## 12. Check your understanding

1. Is the LLM trained on your documents in RAG? *(No.)*
2. Where are your documents stored? *(In the vector database, as vectors plus the original text.)*
3. Who searches the database: the LLM or your code? *(Your code.)*
4. Why must documents and questions use the same embedding model? *(So their numbers can be compared.)*
5. What does the LLM actually receive? *(One prompt: instructions, the retrieved chunks and the question.)*

If you can answer these, you understand RAG. 🎉

---

## The whole thing in 5 lines

```
1. Split your documents into small chunks.
2. Turn each chunk into a vector and store it in a vector database.
3. When a question comes in, turn it into a vector too.
4. Find the chunks whose vectors are closest to the question's vector.
5. Send those chunks + the question to the LLM, and it writes the answer.
```
