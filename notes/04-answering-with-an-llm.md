# 4. Answering with an LLM

## In one line

**We give the LLM the top chunks plus the question, with strict rules ("only use this text, cite it, and say you don't know if it isn't there"), and it writes the answer.**

## The whole answering flow

![What happens when a user asks a question](../images/answer-flow.svg)

1. **The user asks** a question.
2. **The embedding model** (on your PC) turns the question into 384 numbers.
3. **Search** compares that vector with every chunk's vector in `index.json` and scores each one.
4. **The top 3 chunks** are kept.
5. **We build the prompt**: rules + the 3 chunks (as text, numbered) + the question.
6. **The LLM** (Gemini, in Google's cloud) reads it and writes the answer. This is the **only** step that leaves your computer.
7. **The answer** comes back with citations like `[1]`, `[2]`.

## Simple definitions

| Word | Meaning |
|---|---|
| **LLM** | Large Language Model: the AI that reads text and writes answers (Gemini, Claude, GPT…). |
| **Prompt** | Everything we send to the LLM in one request. |
| **System instruction** (or **system prompt**) | The rules part of the prompt: how the LLM should behave. |
| **Context** | The retrieved chunks we paste into the prompt. |
| **Citation** | A marker like `[2]` that says which chunk a fact came from. |
| **Hallucination** | When the LLM confidently makes something up. |
| **Free tier** | Limited free use of a paid API, counted in requests per minute or per day. |

## What we actually send

**The rules (system instruction):**

```
You are a support assistant for Quillbyte.
Answer the question using ONLY the numbered context passages.
- After each fact, cite the passage like [1] or [2].
- If the context does not contain the answer, say "I don't know based on the documents." Do not guess.
- Keep the answer short and clear.
```

**The message (context + question):**

```
Context:
[1] (refund-policy.md)
...yearly plans are not refundable. If you cancel after 30 days...

[2] (refund-policy.md)
# Refund Policy ... Yearly plans: full refund within 30 days...

[3] (refund-policy.md)
...

Question: Can I get a refund on my yearly plan?
```

The LLM gets **text only**. It never sees vectors, never touches `index.json`, and never searches anything. **Our code** did all of that before calling it.

## What `[1, 2]` means

Those are **citations**. We numbered the chunks `[1]`, `[2]`, `[3]` in the prompt, and the rules told the LLM to mark which chunk each fact came from.

```
"After 30 days, yearly plans are not refundable [1, 2]."
                                                 ↑
                  this fact appears in chunk 1 and chunk 2
```

Why that's useful:

- **Trust:** the user (or you) can check the original text.
- **Debugging:** if an answer is wrong, you can see whether search brought the wrong chunk or the LLM misread a good one.
- **Portfolio-worthy:** "answers with sources" is what real products like NotebookLM show.

The numbers only mean something if you also show **which chunk is which**, e.g. print `[1] refund-policy.md#1` under the answer.

## "I don't know" instead of guessing

Our real test, with a question the documents don't answer:

```
Question: Is there a Chrome extension?
Search found: faq.md (browsers, devices…), score 0.6, related but not the answer
Answer:  "I don't know based on the documents."  ✅
```

Search can't tell "related" from "actually answers it", but the LLM can, because it reads the text. That's why the rule "if it's not in the context, say you don't know" is the main protection against made-up answers.

## The open-book exam, again

| In the exam | In our code |
|---|---|
| The assistant finds 3 pages | `search()` returns the top 3 chunks |
| Puts them on the desk with page numbers | Builds the prompt with `[1] [2] [3]` |
| Exam rules: "only use these pages" | The system instruction |
| The student writes the answer | The LLM |
| The student cites page numbers | `[1, 2]` in the answer |
| Pages are taken away after | The LLM remembers nothing; every question starts fresh |

## Choosing an LLM (and keeping it free)

**API usage is not the same as a chat subscription.** A Claude or ChatGPT subscription covers using the app (and, for Claude, Claude Code). Calls that **your own code** makes go through an **API**, which is billed separately, per use. (Some Claude plans, such as Max, include monthly API credits. Pro and Free don't.)

To keep this project free, we use **Google Gemini's free tier**. Our real limits (Dec 2026):

| Model | Per minute | Per day | Use |
|---|---|---|---|
| **Gemini 3.5 Flash Lite** | 15 | **500** | ✅ Main model |
| Gemini 3.8 Flash | 5 | 20 | Better quality, for comparing |
| Gemma 4 31B | 30 | 14,400 | Backup (an open model: 31 **billion** parameters) |

One of our questions is about **1,000–1,500 tokens** (1 token ≈ ¾ of a word), so these limits are plenty.

**Free-tier catch:** on free tiers, providers may use your prompts to improve their products. That's fine for our fake Quillbyte docs, but not for a real client's private documents. Use a paid tier or a local model for those.

### Swapping LLMs is easy

Only [`llm.ts`](../v0/src/llm.ts) knows which LLM we use. The prompt, the context building, search and embeddings don't change. Switching between Claude and Gemini only meant changing the client and these names:

| Claude | Gemini | Meaning |
|---|---|---|
| `system` | `systemInstruction` | the rules |
| `messages` | `contents` | context + question |
| `max_tokens` | `maxOutputTokens` | longest allowed answer |

The model name lives in `config.ts` (`LLM_MODEL`), so trying another Gemini model is a one-line change.

## Embedding model vs LLM: don't mix them up

| | Embedding model (bge-small) | LLM (Gemini) |
|---|---|---|
| Job | Text → 384 numbers | Text → written answer |
| Runs | On your PC, free, no limits | In the cloud, free tier with limits |
| Used in | Ingest (chunks) **and** ask (question) | Only in ask, once per question |
| Size | 33 million parameters | Billions of parameters |

## In our code

- [`v0/src/llm.ts`](../v0/src/llm.ts): `answerQuestion(question, results)` builds the numbered context, sends the rules plus the message to Gemini, and returns the answer text.
- [`v0/src/ask.ts`](../v0/src/ask.ts): loads the index → embeds the question → searches → calls `answerQuestion` → prints the answer.
- The API key lives in `v0/.env` as `GEMINI_API_KEY`. It is never committed (`.gitignore` covers `.env`).
