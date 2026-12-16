// The daily question limit per user (DESIGN.md Q9.1), counted from the messages table
// since midnight UTC. Used by the chat route (to refuse) and GET /me (to show the count).
import { and, count, eq, gte, sql } from "drizzle-orm";
import { DAILY_MESSAGE_LIMIT } from "../config.ts";
import { db } from "../db/client.ts";
import { messages } from "../db/schema.ts";

export async function messagesLeftToday(userId: string): Promise<number> {
  const [{ today }] = await db
    .select({ today: count() })
    .from(messages)
    .where(and(eq(messages.userId, userId), gte(messages.createdAt, sql`date_trunc('day', now())`)));
  return Math.max(0, DAILY_MESSAGE_LIMIT - today);
}
