// ─────────────────────────────────────────────────────────────────────────────
// YOUR TASK 4 (≈1 h): vector search with pgvector
// Test it: npm run try:search -- <spaceId> "your question"
// ─────────────────────────────────────────────────────────────────────────────
// v0 scored every chunk in a JavaScript loop (vectorStore.ts, search). Now the
// database does it, only within one space, and the HNSW index lets it skip most rows.
//
// The SQL you're building (Drizzle writes it for you):
//
//   SELECT c.id, c.document_id, d.file_name, c.page, c.text,
//          1 - (c.embedding <=> $queryVector) AS score
//   FROM chunks c
//   JOIN documents d ON d.id = c.document_id
//   WHERE c.space_id = $spaceId AND d.status = 'ready'
//   ORDER BY c.embedding <=> $queryVector
//   LIMIT $k;
//
// <=> is pgvector's COSINE DISTANCE: 0 = same meaning, bigger = further apart.
// v0's score was similarity (higher = closer), so: similarity = 1 - distance.
import { and, cosineDistance, eq, sql } from "drizzle-orm";
import { TOP_K } from "../config.ts";
import { db } from "../db/client.ts";
import { chunks, documents } from "../db/schema.ts";
import type { RetrievedChunk } from "./types.ts";

/** The k chunks in this space closest in meaning to the question vector. */
export async function searchChunks(
  spaceId: string,
  queryVector: number[],
  k = TOP_K,
): Promise<RetrievedChunk[]> {
  // TODO 1: const distance = cosineDistance(chunks.embedding, queryVector);
  //
  // TODO 2: build the query with db.select({ … }).from(chunks) …
  //   - select: id, documentId, fileName (from documents), page, text, and
  //       score: sql<number>`1 - (${distance})`
  //   - .innerJoin(documents, eq(documents.id, chunks.documentId))   → for the file name
  //   - .where(and(eq(chunks.spaceId, spaceId), eq(documents.status, "ready")))
  //   - .orderBy(distance)   ← order by the DISTANCE (smallest first), not by score:
  //                            the HNSW index is only used for "ORDER BY <distance> ASC"
  //   - .limit(k)
  //
  // TODO 3: return the rows (they already have the RetrievedChunk shape).
  throw new Error("TODO: searchChunks (src/rag/search.ts, task 4)");
}
