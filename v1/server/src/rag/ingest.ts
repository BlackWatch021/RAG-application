// ─────────────────────────────────────────────────────────────────────────────
// YOUR TASK 3 (≈1 h): the ingest pipeline for one document
// Test it: npm run try:ingest -- <documentId>
// ─────────────────────────────────────────────────────────────────────────────
// file → pages → chunks → vectors → rows in the chunks table.
// The worker (Claude, milestone 6) calls this for each pending document and handles
// the statuses (processing → ready / failed), retries and SSE events. This function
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

export async function ingestDocument(documentId: string): Promise<{ chunkCount: number }> {
  // ── Done for you: load the document row, download its file, extract the pages ──
  const [document] = await db.select().from(documents).where(eq(documents.id, documentId));
  if (!document) throw new Error(`Document ${documentId} not found`);

  const file = await downloadFile(document.storagePath);
  const pages = await extractPages(file, document.sourceType);

  // TODO 1: chunk the pages with chunkPages(pages). Call the result `drafts`.

  // ── Done for you: the per-user chunk limit (DESIGN.md Q9.3). Uncomment after TODO 1.
  // await assertChunkBudget(document.userId, document.id, drafts.length);

  // TODO 2: embed all the chunk texts with embedPassages(drafts.map(...)).
  //         You get one vector per chunk, in the same order as drafts.

  // TODO 3: save the chunks in ONE transaction:  await db.transaction(async (tx) => { … })
  //   a) Delete this document's old chunks first:
  //        tx.delete(chunks).where(eq(chunks.documentId, document.id))
  //      This makes ingest safe to run again after a crash: no duplicate chunks.
  //   b) Insert one row per chunk:
  //        { documentId: document.id, spaceId: document.spaceId,
  //          chunkIndex, page, text, embedding: vectors[i] }
  //      Insert in groups of about 100 rows (tx.insert(chunks).values(group)):
  //      one INSERT with 1,000 vectors of 384 numbers is a very large query.
  //   If anything fails inside the transaction, NOTHING is saved (all or nothing).

  // TODO 4: return { chunkCount: drafts.length }.

  throw new Error("TODO: ingestDocument (src/rag/ingest.ts, task 3)");
}

/** Done for you: throws if these chunks would take the user over MAX_CHUNKS_PER_USER. */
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
