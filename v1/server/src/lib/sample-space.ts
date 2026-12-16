// Every new account gets a ready-made space with a fictional health policy, so a visitor
// can ask questions within seconds instead of hunting for a PDF first.
// The document goes through the normal pipeline (Storage → worker → chunks), and the
// user can delete it like any other (it counts toward their document limit).
import { readFile } from "node:fs/promises";
import { db } from "../db/client.ts";
import { spaces } from "../db/schema.ts";
import { countPdfPages } from "../rag/extract.ts";
import { addDocument } from "./add-document.ts";

const SAMPLE = {
  spaceName: "Sample: Health insurance",
  fileName: "Brightleaf Family Health Plan.pdf",
  // samples/sample-health-policy.pdf, found from this file's location (not the working directory)
  path: new URL("../../samples/sample-health-policy.pdf", import.meta.url),
};

let sampleFile: Promise<{ body: Buffer; pageCount: number }> | null = null;

/** Reads the sample PDF once and keeps it in memory (it's small). */
function loadSample() {
  sampleFile ??= readFile(SAMPLE.path).then(async (body) => ({ body, pageCount: await countPdfPages(body) }));
  sampleFile.catch(() => (sampleFile = null)); // try again next time if it failed
  return sampleFile;
}

export async function createSampleSpace(userId: string): Promise<void> {
  const { body, pageCount } = await loadSample();
  const [space] = await db
    .insert(spaces)
    .values({ userId, name: SAMPLE.spaceName, type: "insurance" })
    .returning({ id: spaces.id });

  await addDocument({
    userId,
    spaceId: space.id,
    name: SAMPLE.fileName,
    sourceType: "pdf",
    body,
    contentType: "application/pdf",
    pageCount,
  });
}
