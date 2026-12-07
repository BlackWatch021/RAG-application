# Learning Notes

Notes written while building this project, step by step. Each file explains one idea in plain language, with real examples from the code.

New to RAG? Read the [main README](../README.md) first for the big picture, then these notes for the details.

| # | Topic | What you'll learn |
|---|---|---|
| 1 | [Chunking](01-chunking.md) | Why documents are split into pieces, what overlap is, and what can go wrong |
| 2 | [Embeddings and vectors](02-embeddings.md) | How text becomes numbers, why it's always 384 numbers, and how we compare them |
| 3 | [Vector store and search](03-vector-store-and-search.md) | What's in `index.json`, how search picks the top 3 chunks, and why it always returns something |
| 4 | [Answering with an LLM](04-answering-with-an-llm.md) | The full answering flow (with diagram), the prompt, what `[1, 2]` citations mean, "I don't know", and using a free LLM |

More notes will be added as the project grows (evaluation, better chunking).
