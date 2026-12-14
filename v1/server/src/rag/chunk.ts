// ─────────────────────────────────────────────────────────────────────────────
// YOUR TASK 2 (≈1 h): chunking that remembers page numbers
// Test it: npm run try:chunk
// ─────────────────────────────────────────────────────────────────────────────
// v0 chunked a whole file. Here each PAGE is chunked on its own, so every chunk
// belongs to exactly one page, which the citation "health.pdf, p. 12" needs.
// Trade-off: a sentence that runs across a page break is split between two
// chunks. That's acceptable for the MVP (heading-based chunking can come later).
import { CHUNK_OVERLAP, CHUNK_SIZE } from "../config.ts";
import type { ChunkDraft, PageText } from "./types.ts";

/** Fixed-size chunks with overlap. Same as v0. */
export function chunkText(text: string, size = CHUNK_SIZE, overlap = CHUNK_OVERLAP): string[] {
  // TODO 1: copy your chunkText from v0/src/chunks.ts. It already works.
  throw new Error("TODO: chunkText (src/rag/chunk.ts, task 2)");
}

/** Chunks every page, keeping each chunk's page number. */
export function chunkPages(pages: PageText[]): ChunkDraft[] {
  // TODO 2: make the result array, and a counter chunkIndex = 0.
  //         The counter keeps counting ACROSS pages: 0, 1, 2 … for the whole document
  //         (page 1 → 0–4, page 2 → 5–9, …), not starting from 0 on each page.
  // TODO 3: for each page, run chunkText(page.text), and for each piece push
  //         { chunkIndex, page: page.page, text: piece }, then add 1 to the counter.
  // TODO 4: skip pieces that are only whitespace (piece.trim() === "").
  // TODO 5: return the result.
  throw new Error("TODO: chunkPages (src/rag/chunk.ts, task 2)");
}
