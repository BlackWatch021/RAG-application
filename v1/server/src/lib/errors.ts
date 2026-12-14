import type { ErrorRequestHandler } from "express";
import multer from "multer";
import { z, ZodError } from "zod";
import { IngestError } from "../rag/types.ts";

/** Throw this from a route to send a specific status code and message. */
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

export const notFound = (what = "Not found") => new HttpError(404, what);

/** Validates a :id route parameter. Invalid ids get a 404, like ids that don't exist. */
export function parseId(value: unknown, what = "Not found"): string {
  const result = z.uuid().safeParse(value);
  if (!result.success) throw notFound(what);
  return result.data;
}

/** Turns any thrown error into a JSON response. Express 5 also sends async errors here. */
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  if (err instanceof IngestError) {
    res.status(400).json({ error: err.message });
    return;
  }
  if (err instanceof ZodError) {
    res.status(400).json({
      error: "Invalid request",
      details: err.issues.map((i) => ({ field: i.path.join("."), message: i.message })),
    });
    return;
  }
  if (err instanceof multer.MulterError) {
    const tooBig = err.code === "LIMIT_FILE_SIZE";
    res.status(tooBig ? 413 : 400).json({ error: tooBig ? "The file is too large." : err.message });
    return;
  }
  // Postgres unique violation (e.g. an email that's already registered)
  const pgCode = err?.code ?? err?.cause?.code;
  if (pgCode === "23505") {
    res.status(409).json({ error: "That already exists." });
    return;
  }
  // Errors from express.json(), e.g. invalid JSON or a body that's too large
  if (typeof err?.status === "number" && err.expose) {
    res.status(err.status).json({ error: err.message });
    return;
  }

  console.error(err);
  res.status(500).json({ error: "Something went wrong." });
};
