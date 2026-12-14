// The database tables (DESIGN.md Q7.1). Every table has Row Level Security ON with no
// policies: Supabase's public REST API can't read them; only this server (the DB owner) can.
// Drizzle turns this file into SQL migrations:
//   npm run db:generate   → writes SQL into ./drizzle (review it!)
//   npm run db:migrate    → runs it against Supabase
import {
  bigserial,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
  vector,
} from "drizzle-orm/pg-core";
import { EMBEDDING_DIMENSIONS } from "../config.ts";
import type { Source } from "../rag/types.ts";

export const SPACE_TYPES = ["insurance", "manual", "general"] as const;
export const SOURCE_TYPES = ["pdf", "text"] as const;
export const DOCUMENT_STATUSES = ["pending", "processing", "ready", "failed"] as const;
export type DocumentStatus = (typeof DOCUMENT_STATUSES)[number];

const createdAt = () =>
  timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  username: text("username").unique(),
  passwordHash: text("password_hash").notNull(),
  firstName: text("first_name"),
  lastName: text("last_name"),
  createdAt: createdAt(),
}).enableRLS();

export const spaces = pgTable(
  "spaces",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    type: text("type", { enum: SPACE_TYPES }).notNull().default("general"),
    instructions: text("instructions"), // optional free text, added to the preset
    createdAt: createdAt(),
  },
  (t) => [index("spaces_user_id_idx").on(t.userId)],
).enableRLS();

export const documents = pgTable(
  "documents",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    spaceId: uuid("space_id")
      .notNull()
      .references(() => spaces.id, { onDelete: "cascade" }),
    // Copy of the space's owner, for quick owner checks and per-user limits
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    fileName: text("file_name").notNull(),
    sourceType: text("source_type", { enum: SOURCE_TYPES }).notNull(),
    storagePath: text("storage_path").notNull(), // where the file is in Supabase Storage
    pageCount: integer("page_count"),
    status: text("status", { enum: DOCUMENT_STATUSES }).notNull().default("pending"),
    errorMessage: text("error_message"),
    attempts: integer("attempts").notNull().default(0),
    createdAt: createdAt(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    index("documents_space_id_idx").on(t.spaceId),
    index("documents_user_id_idx").on(t.userId),
    index("documents_status_idx").on(t.status), // the worker's queue lookup
  ],
).enableRLS();

// One row per chunk, so pgvector can index and search them
export const chunks = pgTable(
  "chunks",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    documentId: uuid("document_id")
      .notNull()
      .references(() => documents.id, { onDelete: "cascade" }),
    // Copied from the document, so search can filter by space without a join
    spaceId: uuid("space_id")
      .notNull()
      .references(() => spaces.id, { onDelete: "cascade" }),
    chunkIndex: integer("chunk_index").notNull(), // 0, 1, 2… within the document
    page: integer("page"), // null for pasted text
    text: text("text").notNull(), // what the LLM reads
    embedding: vector("embedding", { dimensions: EMBEDDING_DIMENSIONS }).notNull(),
  },
  (t) => [
    index("chunks_document_id_idx").on(t.documentId),
    index("chunks_space_id_idx").on(t.spaceId),
    // HNSW: the "clever index" that lets search skip most rows
    index("chunks_embedding_hnsw_idx").using("hnsw", t.embedding.op("vector_cosine_ops")),
  ],
).enableRLS();

// Status history: one row per status change
export const documentEvents = pgTable(
  "document_events",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    documentId: uuid("document_id")
      .notNull()
      .references(() => documents.id, { onDelete: "cascade" }),
    status: text("status", { enum: DOCUMENT_STATUSES }).notNull(),
    message: text("message"),
    createdAt: createdAt(),
  },
  (t) => [index("document_events_document_id_idx").on(t.documentId, t.createdAt)],
).enableRLS();

export const messages = pgTable(
  "messages",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    spaceId: uuid("space_id")
      .notNull()
      .references(() => spaces.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    question: text("question").notNull(),
    answer: text("answer").notNull(),
    // A copy of file + page, so old answers keep their sources after a document is deleted
    sources: jsonb("sources").$type<Source[]>().notNull().default([]),
    createdAt: createdAt(),
  },
  (t) => [
    index("messages_space_id_idx").on(t.spaceId, t.createdAt),
    index("messages_user_id_idx").on(t.userId, t.createdAt), // daily-limit count
  ],
).enableRLS();

export type User = typeof users.$inferSelect;
export type Space = typeof spaces.$inferSelect;
export type Document = typeof documents.$inferSelect;
