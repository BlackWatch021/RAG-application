// Vector search with pgvector. v0 scored every chunk in a JavaScript loop; now the
// database does it, only within one space, and the HNSW index lets it skip most rows.
//
// The SQL Drizzle builds:
//   SELECT c.id, c.document_id, d.file_name, c.page, c.text,
//          1 - (c.embedding <=> $queryVector) AS score
//   FROM chunks c JOIN documents d ON d.id = c.document_id
//   WHERE c.space_id = $spaceId AND d.status = 'ready'
//   ORDER BY c.embedding <=> $queryVector
//   LIMIT $k;
//
// <=> is pgvector's COSINE DISTANCE (0 = same meaning). Similarity = 1 - distance.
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
  const distance = cosineDistance(chunks.embedding, queryVector);

  return db
    .select({
      id: chunks.id,
      documentId: chunks.documentId,
      fileName: documents.fileName,
      page: chunks.page,
      text: chunks.text,
      score: sql<number>`1 - (${distance})`.mapWith(Number),
    })
    .from(chunks)
    .innerJoin(documents, eq(documents.id, chunks.documentId))
    .where(and(eq(chunks.spaceId, spaceId), eq(documents.status, "ready")))
    // Order by the DISTANCE ascending: that's the form the HNSW index can speed up
    .orderBy(distance)
    .limit(k);
}
