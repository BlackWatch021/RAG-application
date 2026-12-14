// "Is this yours?" checks (DESIGN.md Q9.4). Anything that isn't found OR isn't
// owned by the user gets the same 404, so the API never reveals that it exists.
import { and, eq } from "drizzle-orm";
import { db } from "../db/client.ts";
import { documents, spaces, type Document, type Space } from "../db/schema.ts";
import { notFound, parseId } from "./errors.ts";

export async function getOwnedSpace(spaceIdParam: unknown, userId: string): Promise<Space> {
  const spaceId = parseId(spaceIdParam, "Space not found.");
  const [space] = await db
    .select()
    .from(spaces)
    .where(and(eq(spaces.id, spaceId), eq(spaces.userId, userId)));
  if (!space) throw notFound("Space not found.");
  return space;
}

export async function getOwnedDocument(documentIdParam: unknown, userId: string): Promise<Document> {
  const documentId = parseId(documentIdParam, "Document not found.");
  const [document] = await db
    .select()
    .from(documents)
    .where(and(eq(documents.id, documentId), eq(documents.userId, userId)));
  if (!document) throw notFound("Document not found.");
  return document;
}
