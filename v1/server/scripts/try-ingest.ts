// Checks task 3 (ingest.ts) on a real uploaded document.
// Run: npm run try:ingest -- <documentId>
// Get a documentId by uploading a PDF: POST /spaces/:spaceId/documents (see README).
import { asc, eq } from "drizzle-orm";
import { EMBEDDING_DIMENSIONS } from "../src/config.ts";
import { db, sql } from "../src/db/client.ts";
import { chunks } from "../src/db/schema.ts";
import { ingestDocument } from "../src/rag/ingest.ts";
import { check, heading, summary } from "./check.ts";

const documentId = process.argv[2];
if (!documentId) {
  console.error("Usage: npm run try:ingest -- <documentId>");
  process.exit(1);
}

try {
  heading("first run");
  const started = Date.now();
  const { chunkCount } = await ingestDocument(documentId);
  console.log(`${chunkCount} chunks in ${Date.now() - started} ms`);

  const rows = await db
    .select()
    .from(chunks)
    .where(eq(chunks.documentId, documentId))
    .orderBy(asc(chunks.chunkIndex));
  check("rows in the database = chunkCount", rows.length === chunkCount, `${rows.length} rows`);
  check(`every row has a ${EMBEDDING_DIMENSIONS}-number vector`, rows.every((r) => r.embedding.length === EMBEDDING_DIMENSIONS));
  check("every row has the document's space", rows.every((r) => r.spaceId === rows[0]?.spaceId));

  heading("second run (must not create duplicates)");
  await ingestDocument(documentId);
  const [{ n }] = await sql`select count(*)::int as n from chunks where document_id = ${documentId}`;
  check("same number of rows after running it again", n === chunkCount, `${n} rows`);

  heading("first chunk");
  const first = rows[0];
  if (first) console.log(`#${first.chunkIndex} · page ${first.page}\n${first.text}`);
} finally {
  await sql.end(); // close the DB connection so the script exits
}

summary();
