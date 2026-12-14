import { and, desc, eq } from "drizzle-orm";
import { Router } from "express";
import { z } from "zod";
import { requireAuth, userIdOf } from "../auth/middleware.ts";
import { db } from "../db/client.ts";
import { documents, SPACE_TYPES, spaces } from "../db/schema.ts";
import { getOwnedSpace } from "../lib/ownership.ts";
import { deleteFiles } from "../lib/storage.ts";

export const spacesRouter = Router();
spacesRouter.use("/spaces", requireAuth);

const CreateSpaceBody = z.object({
  name: z.string().trim().min(1).max(100),
  type: z.enum(SPACE_TYPES).default("general"),
  instructions: z.string().trim().max(2000).optional(),
});

const UpdateSpaceBody = CreateSpaceBody.partial().refine(
  (body) => Object.keys(body).length > 0,
  "Send at least one field to change.",
);

spacesRouter.get("/spaces", async (req, res) => {
  const list = await db
    .select()
    .from(spaces)
    .where(eq(spaces.userId, userIdOf(req)))
    .orderBy(desc(spaces.createdAt));
  res.json({ spaces: list });
});

spacesRouter.post("/spaces", async (req, res) => {
  const body = CreateSpaceBody.parse(req.body);
  const [space] = await db
    .insert(spaces)
    .values({ ...body, userId: userIdOf(req) })
    .returning();
  res.status(201).json({ space });
});

spacesRouter.get("/spaces/:spaceId", async (req, res) => {
  const space = await getOwnedSpace(req.params.spaceId, userIdOf(req));
  res.json({ space });
});

spacesRouter.patch("/spaces/:spaceId", async (req, res) => {
  const userId = userIdOf(req);
  const space = await getOwnedSpace(req.params.spaceId, userId);
  const body = UpdateSpaceBody.parse(req.body);
  const [updated] = await db
    .update(spaces)
    .set(body)
    .where(and(eq(spaces.id, space.id), eq(spaces.userId, userId)))
    .returning();
  res.json({ space: updated });
});

spacesRouter.delete("/spaces/:spaceId", async (req, res) => {
  const userId = userIdOf(req);
  const space = await getOwnedSpace(req.params.spaceId, userId);

  // The database cascade can't reach Storage, so collect the file paths first
  const files = await db
    .select({ path: documents.storagePath })
    .from(documents)
    .where(eq(documents.spaceId, space.id));

  // Deletes the space's documents, chunks, status history and messages too
  await db.delete(spaces).where(and(eq(spaces.id, space.id), eq(spaces.userId, userId)));

  // A leftover file is harmless; a failed DB delete is not. So files go second.
  await deleteFiles(files.map((f) => f.path)).catch((err) =>
    console.error(`Could not delete files of space ${space.id}:`, err),
  );

  res.status(204).end();
});
