// The ingest pipeline for one document:
// file → pages → chunks → vectors → rows in the chunks table.
// The worker (src/worker.ts) calls this for each pending document and handles the
// statuses (processing → ready / failed), retries and SSE events. This function
// only does the work, and throws if something goes wrong.
import { and, count, eq, ne } from "drizzle-orm";
import { MAX_CHUNKS_PER_USER } from "../config.ts";
import { db } from "../db/client.ts";
import { chunks, documents } from "../db/schema.ts";
import { downloadFile } from "../lib/storage.ts";
import { chunkPages } from "./chunk.ts";
import { embedPassages } from "./embed.ts";
import { extractPages } from "./extract.ts";
import { IngestError } from "./types.ts";

const INSERT_GROUP_SIZE = 100; // rows per INSERT: one query with 1,000 vectors is very large

export async function ingestDocument(documentId: string): Promise<{ chunkCount: number }> {
  const [document] = await db.select().from(documents).where(eq(documents.id, documentId));
  if (!document) throw new Error(`Document ${documentId} not found`);

  const file = await downloadFile(document.storagePath);
  const pages = await extractPages(file, document.sourceType);

  const drafts = chunkPages(pages);
  if (drafts.length === 0) throw new IngestError("No text was found in this document.");
  await assertChunkBudget(document.userId, document.id, drafts.length);

  const vectors = await embedPassages(drafts.map((d) => d.text));

  // All or nothing: if any insert fails, the old chunks stay and nothing half-done is saved
  await db.transaction(async (tx) => {
    // Re-running after a crash replaces the chunks instead of duplicating them
    await tx.delete(chunks).where(eq(chunks.documentId, document.id));

    const rows = drafts.map((draft, i) => ({
      documentId: document.id,
      spaceId: document.spaceId,
      chunkIndex: draft.chunkIndex,
      page: draft.page,
      text: draft.text,
      embedding: vectors[i],
    }));

    for (let i = 0; i < rows.length; i += INSERT_GROUP_SIZE) {
      await tx.insert(chunks).values(rows.slice(i, i + INSERT_GROUP_SIZE));
    }
  });

  return { chunkCount: drafts.length };
}

/** Throws if these chunks would take the user over MAX_CHUNKS_PER_USER (DESIGN.md Q9.3). */
async function assertChunkBudget(userId: string, documentId: string, newChunks: number) {
  // Chunks the user already has in their OTHER documents
  const [{ existing }] = await db
    .select({ existing: count() })
    .from(chunks)
    .innerJoin(documents, eq(documents.id, chunks.documentId))
    .where(and(eq(documents.userId, userId), ne(documents.id, documentId)));

  if (existing + newChunks > MAX_CHUNKS_PER_USER) {
    throw new IngestError(
      `This document is too long for your remaining space (${newChunks} chunks, ` +
        `${MAX_CHUNKS_PER_USER - existing} left). Delete a document or upload a shorter one.`,
    );
  }
}
