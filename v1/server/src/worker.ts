// The background worker: turns `pending` documents into searchable chunks.
// The `documents.status` column IS the queue (DESIGN.md Q7.4):
//   pending → processing → ready / failed
// Every status change updates the row, adds a document_events row, and is
// published to the browser over SSE.
import { eq } from "drizzle-orm";
import { MAX_INGEST_ATTEMPTS, RETRY_AFTER_SECONDS, WORKER_POLL_MS } from "./config.ts";
import { db, sql } from "./db/client.ts";
import { documentEvents, documents, type DocumentStatus } from "./db/schema.ts";
import { publishStatus } from "./events.ts";
import { ingestDocument } from "./rag/ingest.ts";
import { IngestError } from "./rag/types.ts";

type ClaimedDocument = { id: string; spaceId: string; attempts: number };

let running = false;
let wakeRequested = false;

/** Starts the worker: re-queues documents a crash left behind, then processes the queue. */
export async function startWorker(): Promise<void> {
  await requeueStuckDocuments();
  wakeWorker();
  // Safety net: also check the queue on a timer (e.g. for retries that are now due)
  setInterval(wakeWorker, WORKER_POLL_MS).unref();
}

/** Asks the worker to check the queue now (called right after an upload). */
export function wakeWorker(): void {
  if (running) {
    wakeRequested = true; // it's busy: it will look again when it finishes
    return;
  }
  void processQueue();
}

async function processQueue(): Promise<void> {
  running = true;
  try {
    do {
      wakeRequested = false;
      let document: ClaimedDocument | null;
      while ((document = await claimNextDocument())) {
        await processDocument(document); // one at a time: embedding is heavy on a small server
      }
    } while (wakeRequested);
  } catch (err) {
    console.error("Worker error:", err);
  } finally {
    running = false;
  }
}

/**
 * Takes the oldest pending document and marks it `processing`, in one statement.
 * FOR UPDATE SKIP LOCKED means two workers could never take the same document
 * (only one runs today, but it keeps the queue correct if that changes).
 */
async function claimNextDocument(): Promise<ClaimedDocument | null> {
  const [row] = await sql<{ id: string; space_id: string; attempts: number }[]>`
    update documents
    set status = 'processing', attempts = attempts + 1, error_message = null, updated_at = now()
    where id = (
      select id from documents
      where status = 'pending'
        and (attempts = 0 or updated_at < now() - make_interval(secs => ${RETRY_AFTER_SECONDS}))
      order by created_at
      limit 1
      for update skip locked
    )
    returning id, space_id, attempts`;
  if (!row) return null;

  const document = { id: row.id, spaceId: row.space_id, attempts: row.attempts };
  await addEvent(document, "processing", row.attempts > 1 ? `Attempt ${row.attempts}` : null);
  return document;
}

async function processDocument(document: ClaimedDocument): Promise<void> {
  const started = Date.now();
  try {
    const { chunkCount } = await ingestDocument(document.id);
    await setStatus(document, "ready", null, `${chunkCount} chunks in ${Date.now() - started} ms`);
    console.log(`Document ${document.id}: ready (${chunkCount} chunks)`);
  } catch (err) {
    if (err instanceof IngestError) {
      // A problem with the file itself (scanned, too long…): retrying won't help
      await setStatus(document, "failed", err.message);
    } else if (document.attempts < MAX_INGEST_ATTEMPTS) {
      // Probably temporary (network, Storage, database): try again later
      console.error(`Document ${document.id}: attempt ${document.attempts} failed, will retry:`, err);
      await setStatus(document, "pending", null, `Attempt ${document.attempts} failed; retrying`);
    } else {
      console.error(`Document ${document.id}: giving up after ${document.attempts} attempts:`, err);
      await setStatus(document, "failed", "Processing failed. Please delete it and upload it again.");
    }
  }
}

/** On startup: documents left in `processing` by a crash or restart go back to the queue (Q10.2). */
async function requeueStuckDocuments(): Promise<void> {
  const stuck = await db
    .update(documents)
    .set({ status: "pending" })
    .where(eq(documents.status, "processing"))
    .returning({ id: documents.id, spaceId: documents.spaceId, attempts: documents.attempts });

  for (const document of stuck) {
    await addEvent(document, "pending", "Re-queued after a server restart");
  }
  if (stuck.length > 0) console.log(`Re-queued ${stuck.length} document(s) left processing`);
}

async function setStatus(
  document: ClaimedDocument,
  status: DocumentStatus,
  errorMessage: string | null,
  eventMessage: string | null = errorMessage,
): Promise<void> {
  const [updated] = await db
    .update(documents)
    .set({ status, errorMessage })
    .where(eq(documents.id, document.id))
    .returning({ id: documents.id });
  if (!updated) return; // the document was deleted while it was being processed

  await addEvent(document, status, eventMessage, errorMessage);
}

/** Records the change in the history table and tells any open browser tabs. */
async function addEvent(
  document: { id: string; spaceId: string },
  status: DocumentStatus,
  message: string | null,
  error: string | null = null,
): Promise<void> {
  try {
    await db.insert(documentEvents).values({ documentId: document.id, status, message });
  } catch {
    return; // deleted in the meantime: nothing to record or announce
  }
  publishStatus({ documentId: document.id, spaceId: document.spaceId, status, error });
}
