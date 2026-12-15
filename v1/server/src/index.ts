// Starts the Express API and the background worker. Run with: npm run dev
import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import { sql } from "./db/client.ts";
import { env, isProduction } from "./env.ts";
import { errorHandler } from "./lib/errors.ts";
import { warmUpEmbeddings } from "./rag/embed.ts";
import { authRouter } from "./routes/auth.ts";
import { chatRouter } from "./routes/chat.ts";
import { documentsRouter } from "./routes/documents.ts";
import { spacesRouter } from "./routes/spaces.ts";
import { startWorker } from "./worker.ts";

const app = express();

if (isProduction) app.set("trust proxy", 1); // behind nginx on EC2, for secure cookies

// Only the frontend may call the API, with cookies
app.use(cors({ origin: env.CLIENT_ORIGIN, credentials: true }));
app.use(express.json({ limit: "1mb" })); // pasted text is up to 300K characters
app.use(cookieParser());

app.get("/health", (_req, res) => {
  res.json({ ok: true });
});

// Checks the database connection and that pgvector is enabled
app.get("/health/db", async (_req, res) => {
  const [row] = await sql`select extversion from pg_extension where extname = 'vector'`;
  res.json({ database: "ok", pgvector: row?.extversion ?? "NOT ENABLED" });
});

app.use(authRouter);
app.use(spacesRouter);
app.use(documentsRouter);
app.use(chatRouter);

app.use((_req, res) => {
  res.status(404).json({ error: "Not found" });
});
app.use(errorHandler);

// Express 5 calls this with an error if listening failed (e.g. the port is already in use)
const server = app.listen(env.PORT, (err?: Error) => {
  if (err) {
    console.error(`Could not start the API on port ${env.PORT}: ${err.message}`);
    process.exit(1);
  }
  console.log(`API running on http://localhost:${env.PORT}`);
});

// Load the embedding model now, so the first upload or question isn't slow
const warmUp = Date.now();
warmUpEmbeddings()
  .then(() => console.log(`Embedding model loaded in ${Date.now() - warmUp} ms`))
  .catch((err) => console.error("Could not load the embedding model:", err));

startWorker().catch((err) => console.error("Could not start the worker:", err));

// Close connections cleanly on Ctrl+C or a restart
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => {
    server.close();
    void sql.end({ timeout: 5 }).finally(() => process.exit(0));
  });
}
