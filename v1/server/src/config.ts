// Every non-secret setting in one place. Secrets live in env.ts (read from .env).
// This file reads no environment variables, so the RAG test scripts can import it
// without needing a database or API keys.

// ── Chunking ────────────────────────────────────────────────────────────────
export const CHUNK_SIZE = 800; // characters per chunk
export const CHUNK_OVERLAP = 150; // characters shared with the previous chunk

// ── Embeddings (local model, runs inside this server) ───────────────────────
export const EMBEDDING_MODEL = "Xenova/bge-small-en-v1.5";
export const EMBEDDING_DIMENSIONS = 384;
export const EMBED_BATCH_SIZE = 16; // chunks per model call
// bge expects this prefix on questions (not on chunks)
export const QUERY_PREFIX =
  "Represent this sentence for searching relevant passages: ";

// ── Retrieval and chat ──────────────────────────────────────────────────────
export const TOP_K = 5; // chunks sent to the LLM per question
export const HISTORY_TURNS = 2; // past Q&A pairs sent with a new question

// ── LLMs (Gemini API) ───────────────────────────────────────────────────────
export const ANSWER_MODEL = "gemini-3.5-flash-lite"; // writes the answers
// Rewrites follow-up questions (id checked against the API model list on 2026-12-14)
export const REWRITE_MODEL = "gemma-4-31b-it";
export const ANSWER_MAX_OUTPUT_TOKENS = 1000;
// When Flash Lite's quota runs out, Gemma answers with a smaller ("lean") prompt,
// because Gemma allows only 16K tokens per minute (DESIGN.md Q9.2)
export const FALLBACK_ANSWER_MODEL = REWRITE_MODEL;
// Who rewrites follow-up questions, tried in this order. Both Gemmas have their own free
// quota. Flash Lite is deliberately NOT here: its 500 calls/day are kept for answers.
// If both fail, the search uses the previous question + the new one (no LLM call).
// timeoutMs: how long to wait for a reply before moving on to the next model.
export const REWRITE_CHAIN = [
  { model: REWRITE_MODEL, timeoutMs: 15_000 },
  { model: "gemma-4-26b-a4b-it", timeoutMs: 15_000 }, // the second Gemma (id checked 2026-12-15)
] as const;
// After a model fails, skip it for a while instead of waiting for it on every follow-up
export const REWRITE_COOLDOWN_MS = 2 * 60_000;
export const ANSWER_TIMEOUT_MS = 45_000; // whole streamed answer, including waiting for the first word
export const LEAN_HISTORY_TURNS = 1;
export const LEAN_TOP_K = 3;
export const LLM_RETRY_DELAYS_MS = [2_000, 4_000, 8_000]; // backoff on "too many requests"
export const MAX_QUESTION_CHARS = 2_000;

// ── Background worker (DESIGN.md Q5, Q10.2) ─────────────────────────────────
export const WORKER_POLL_MS = 10_000; // also checks the queue on a timer, as a safety net
export const MAX_INGEST_ATTEMPTS = 3;
export const RETRY_AFTER_SECONDS = 30; // wait before retrying a document that failed
export const SSE_KEEPALIVE_MS = 25_000;

// ── Limits (DESIGN.md Q9) ───────────────────────────────────────────────────
export const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_PAGES = 100;
export const MAX_TEXT_CHARS = 300_000; // pasted text
export const MAX_DOCUMENTS_PER_USER = 5; // in total, across all spaces
export const MAX_CHUNKS_PER_USER = 1_000;
export const DAILY_MESSAGE_LIMIT = 15;
// Below this many characters per page on average, a PDF is treated as scanned
export const MIN_CHARS_PER_PAGE = 50;

// ── Auth ────────────────────────────────────────────────────────────────────
export const AUTH_COOKIE = "token";
export const TOKEN_TTL_DAYS = 7;
export const BCRYPT_ROUNDS = 10;
