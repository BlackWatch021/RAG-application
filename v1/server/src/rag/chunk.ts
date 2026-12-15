// Chunking that remembers page numbers.
// v0 chunked a whole file. Here each PAGE is chunked on its own, so every chunk
// belongs to exactly one page, which the citation "health.pdf, p. 12" needs.
// Trade-off: a sentence that runs across a page break is split between two
// chunks. That's acceptable for the MVP (heading-based chunking can come later).
import { CHUNK_OVERLAP, CHUNK_SIZE } from "../config.ts";
import type { ChunkDraft, PageText } from "./types.ts";

/** Fixed-size chunks with overlap (same as v0). */
export function chunkText(text: string, size = CHUNK_SIZE, overlap = CHUNK_OVERLAP): string[] {
  if (overlap >= size) throw new Error("Overlap must be smaller than the chunk size");

  const pieces: string[] = [];
  let start = 0;
  while (text.length - start > size) {
    pieces.push(text.slice(start, start + size));
    start += size - overlap;
  }
  if (start < text.length) pieces.push(text.slice(start));
  return pieces;
}

/** Chunks every page, keeping each chunk's page number. chunkIndex counts across the whole document. */
export function chunkPages(pages: PageText[]): ChunkDraft[] {
  const drafts: ChunkDraft[] = [];
  let chunkIndex = 0;

  for (const page of pages) {
    for (const piece of chunkText(page.text)) {
      if (piece.trim() === "") continue;
      drafts.push({ chunkIndex, page: page.page, text: piece });
      chunkIndex++;
    }
  }

  return drafts;
}
