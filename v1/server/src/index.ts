// Starts the Express API. Run with: npm run dev
import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import { sql } from "./db/client.ts";
import { env, isProduction } from "./env.ts";
import { errorHandler } from "./lib/errors.ts";
import { authRouter } from "./routes/auth.ts";
import { documentsRouter } from "./routes/documents.ts";
import { spacesRouter } from "./routes/spaces.ts";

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

app.use((_req, res) => {
  res.status(404).json({ error: "Not found" });
});
app.use(errorHandler);

app.listen(env.PORT, () => {
  console.log(`API running on http://localhost:${env.PORT}`);
});
