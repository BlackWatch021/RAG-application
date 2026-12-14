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
// Rewrites follow-up questions. TODO: check the exact Gemma id in AI Studio's model list.
export const REWRITE_MODEL = "gemma-4-31b-it";
export const ANSWER_MAX_OUTPUT_TOKENS = 1000;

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
