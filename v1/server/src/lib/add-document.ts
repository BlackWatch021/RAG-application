// Stores a new document and queues it for the worker. Used by the upload route and by
// the sample space every new account gets. Checks (limits, "is it a real PDF") happen
// before this is called.
import { randomUUID } from "node:crypto";
import { db } from "../db/client.ts";
import { documentEvents, documents } from "../db/schema.ts";
import { publishStatus } from "../events.ts";
import { wakeWorker } from "../worker.ts";
import { deleteFiles, uploadFile } from "./storage.ts";

export type NewDocument = {
  userId: string;
  spaceId: string;
  name: string;
  sourceType: "pdf" | "text";
  body: Buffer;
  contentType: string;
  pageCount: number | null;
};

/** Uploads the file to Storage, inserts the row as "pending", wakes the worker. */
export async function addDocument(doc: NewDocument): Promise<string> {
  const documentId = randomUUID();
  const extension = doc.sourceType === "pdf" ? "pdf" : "txt";
  const storagePath = `${doc.userId}/${doc.spaceId}/${documentId}.${extension}`;

  await uploadFile(storagePath, doc.body, doc.contentType);
  try {
    await db.transaction(async (tx) => {
      await tx.insert(documents).values({
        id: documentId,
        spaceId: doc.spaceId,
        userId: doc.userId,
        fileName: doc.name,
        sourceType: doc.sourceType,
        storagePath,
        pageCount: doc.pageCount,
        status: "pending",
      });
      await tx.insert(documentEvents).values({ documentId, status: "pending" });
    });
  } catch (err) {
    // Don't leave an orphan file in Storage if the database insert failed
    await deleteFiles([storagePath]).catch(() => {});
    throw err;
  }

  publishStatus({ documentId, spaceId: doc.spaceId, status: "pending" });
  wakeWorker(); // start processing now instead of waiting for the next timer check
  return documentId;
}
