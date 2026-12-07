import path from "node:path";

export const DOCS_DIR = path.join(import.meta.dirname, "..", "docs");
export const DATA_DIR = path.join(import.meta.dirname, "..", "data");
export const CHUNK_SIZE = 800;
export const CHUNK_OVERLAP = 150;
export const EMBEDDING_MODEL = "Xenova/bge-small-en-v1.5";
export const INDEX_FILE = path.join(DATA_DIR, "index.json");
export const LLM_MODEL = "gemini-3.5-flash-lite";
export const QUERY_PREFIX =
  "Represent this sentence for searching relevant passages: ";
