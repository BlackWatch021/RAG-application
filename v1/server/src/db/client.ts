// One shared database connection pool for the whole server.
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { env } from "../env.ts";
import * as schema from "./schema.ts";

// prepare: false keeps it compatible with Supabase's connection pooler
export const sql = postgres(env.DATABASE_URL, { prepare: false, max: 5 });

export const db = drizzle(sql, { schema });
