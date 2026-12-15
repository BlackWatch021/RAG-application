// Secrets and environment settings, read from .env and checked once at startup.
// If something is missing, the server stops with a clear list of what's wrong.
import "dotenv/config";
import { z } from "zod";

const EnvSchema = z.object({
  PORT: z.coerce.number().int().positive().default(4000),
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  CLIENT_ORIGIN: z.string().default("http://localhost:3000"),
  DATABASE_URL: z.string().min(1, "Supabase Session pooler connection string"),
  SUPABASE_URL: z.url(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  STORAGE_BUCKET: z.string().default("documents"),
  JWT_SECRET: z.string().min(32, "use at least 32 random characters"),
  GEMINI_API_KEY: z.string().min(1),
  // Optional second key: used only when the main key's Flash Lite limit is reached (HTTP 429)
  GEMINI_API_KEY_BACKUP: z.string().default(""),
});

const parsed = EnvSchema.safeParse(process.env);

if (!parsed.success) {
  // Prints only variable names and problems, never the values
  const problems = parsed.error.issues
    .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
    .join("\n");
  console.error(`Invalid or missing settings in .env:\n${problems}\nSee .env.example.`);
  process.exit(1);
}

export const env = parsed.data;
export const isProduction = env.NODE_ENV === "production";
