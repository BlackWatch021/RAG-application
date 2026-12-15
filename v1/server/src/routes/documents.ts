import { randomUUID } from "node:crypto";
import { and, count, desc, eq } from "drizzle-orm";
import { Router } from "express";
import multer from "multer";
import { z } from "zod";
import { requireAuth, userIdOf } from "../auth/middleware.ts";
import { MAX_DOCUMENTS_PER_USER, MAX_FILE_BYTES, MAX_PAGES, MAX_TEXT_CHARS } from "../config.ts";
import { db } from "../db/client.ts";
import { documentEvents, documents } from "../db/schema.ts";
import { HttpError } from "../lib/errors.ts";
import { getOwnedDocument, getOwnedSpace } from "../lib/ownership.ts";
import { createDownloadUrl, deleteFiles, uploadFile } from "../lib/storage.ts";
import { startSse } from "../lib/sse.ts";
import { onStatus, publishStatus } from "../events.ts";
import { countPdfPages } from "../rag/extract.ts";
import { wakeWorker } from "../worker.ts";

export const documentsRouter = Router();
documentsRouter.use(["/spaces/:spaceId/documents", "/documents"], requireAuth);

// Keeps the upload in memory (max 10 MB), then it goes straight to Supabase Storage
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_BYTES, files: 1 },
});

const PasteBody = z.object({
  title: z.string().trim().min(1).max(200),
  text: z.string().trim().min(1).max(MAX_TEXT_CHARS, `at most ${MAX_TEXT_CHARS} characters`),
});

// The fields the API returns for a document
const documentFields = {
  id: documents.id,
  spaceId: documents.spaceId,
  fileName: documents.fileName,
  sourceType: documents.sourceType,
  pageCount: documents.pageCount,
  status: documents.status,
  errorMessage: documents.errorMessage,
  createdAt: documents.createdAt,
  updatedAt: documents.updatedAt,
};

documentsRouter.get("/spaces/:spaceId/documents", async (req, res) => {
  const space = await getOwnedSpace(req.params.spaceId, userIdOf(req));
  const list = await db
    .select(documentFields)
    .from(documents)
    .where(eq(documents.spaceId, space.id))
    .orderBy(desc(documents.createdAt));
  res.json({ documents: list });
});

/**
 * Upload a PDF (multipart form, field "file") or paste text (JSON { title, text }).
 * Only quick work happens here; the worker does the slow part in the background.
 */
documentsRouter.post("/spaces/:spaceId/documents", upload.single("file"), async (req, res) => {
  const userId = userIdOf(req);
  const space = await getOwnedSpace(req.params.spaceId, userId);

  // Limit: documents per user, in total across all spaces (DESIGN.md Q9.3)
  const [{ total }] = await db
    .select({ total: count() })
    .from(documents)
    .where(eq(documents.userId, userId));
  if (total >= MAX_DOCUMENTS_PER_USER) {
    throw new HttpError(409, `Document limit reached (${MAX_DOCUMENTS_PER_USER} per user). Delete one first.`);
  }

  const documentId = randomUUID();
  let file: { name: string; sourceType: "pdf" | "text"; body: Buffer; contentType: string; pageCount: number | null };

  if (req.file) {
    // Check the real content, not just the name: every PDF starts with "%PDF-"
    if (req.file.buffer.subarray(0, 5).toString("latin1") !== "%PDF-") {
      throw new HttpError(400, "Only PDF files are supported.");
    }
    const pageCount = await countPdfPages(req.file.buffer); // also rejects broken/locked PDFs
    if (pageCount > MAX_PAGES) {
      throw new HttpError(400, `This PDF has ${pageCount} pages; the limit is ${MAX_PAGES}.`);
    }
    file = {
      // Browsers send file names as latin1; turn them back into UTF-8
      name: Buffer.from(req.file.originalname, "latin1").toString("utf8"),
      sourceType: "pdf",
      body: req.file.buffer,
      contentType: "application/pdf",
      pageCount,
    };
  } else {
    const body = PasteBody.parse(req.body);
    file = {
      name: body.title,
      sourceType: "text",
      body: Buffer.from(body.text, "utf8"),
      contentType: "text/plain; charset=utf-8",
      pageCount: null,
    };
  }

  const extension = file.sourceType === "pdf" ? "pdf" : "txt";
  const storagePath = `${userId}/${space.id}/${documentId}.${extension}`;
  await uploadFile(storagePath, file.body, file.contentType);

  try {
    await db.transaction(async (tx) => {
      await tx.insert(documents).values({
        id: documentId,
        spaceId: space.id,
        userId,
        fileName: file.name,
        sourceType: file.sourceType,
        storagePath,
        pageCount: file.pageCount,
        status: "pending",
      });
      await tx.insert(documentEvents).values({ documentId, status: "pending" });
    });
  } catch (err) {
    // Don't leave an orphan file in Storage if the database insert failed
    await deleteFiles([storagePath]).catch(() => {});
    throw err;
  }

  publishStatus({ documentId, spaceId: space.id, status: "pending" });
  wakeWorker(); // start processing now instead of waiting for the next timer check

  res.status(202).json({ documentId, status: "pending" });
});

/**
 * Live status updates for a space's documents (DESIGN.md Q5.3), over SSE.
 * Open it with: new EventSource(url, { withCredentials: true })
 *   event: snapshot  { documents: [...] }   the current state, sent first (handles refresh/reconnect)
 *   event: status    { documentId, status, error }   each change as it happens
 */
documentsRouter.get("/spaces/:spaceId/documents/events", async (req, res) => {
  const space = await getOwnedSpace(req.params.spaceId, userIdOf(req));
  const stream = startSse(res);

  // Listen first, then read the snapshot, so no change can slip in between unnoticed
  const stopListening = onStatus((event) => {
    if (event.spaceId === space.id) stream.send("status", event);
  });
  res.on("close", stopListening);

  const current = await db
    .select(documentFields)
    .from(documents)
    .where(eq(documents.spaceId, space.id))
    .orderBy(desc(documents.createdAt));
  stream.send("snapshot", { documents: current });
});

/** One document's current status (also the fallback when the SSE stream isn't open). */
documentsRouter.get("/documents/:documentId", async (req, res) => {
  const document = await getOwnedDocument(req.params.documentId, userIdOf(req));
  const { storagePath: _path, userId: _user, attempts: _attempts, ...publicFields } = document;
  res.json({ document: publicFields });
});

/** A short-lived link to download the original file. */
documentsRouter.get("/documents/:documentId/file", async (req, res) => {
  const document = await getOwnedDocument(req.params.documentId, userIdOf(req));
  res.json({ url: await createDownloadUrl(document.storagePath) });
});

documentsRouter.delete("/documents/:documentId", async (req, res) => {
  const userId = userIdOf(req);
  const document = await getOwnedDocument(req.params.documentId, userId);

  // Cascade deletes its chunks and status history
  await db
    .delete(documents)
    .where(and(eq(documents.id, document.id), eq(documents.userId, userId)));
  // Deleting a document doesn't delete chats that cited it: messages keep a copy of their sources

  await deleteFiles([document.storagePath]).catch((err) =>
    console.error(`Could not delete file of document ${document.id}:`, err),
  );

  res.status(204).end();
});
