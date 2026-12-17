// Asking questions (DESIGN.md section 6). The answer streams back over SSE:
//   event: meta     { searchQuestion, model, key, rewrittenBy }   what was searched, which model
//                   answers on which API key, and who rewrote the question (shown in dev mode)
//   event: token    "Yes, dental…"               repeated as the text arrives
//   event: sources  [{ fileName, page }]
//   event: done     { messageId }
//   event: error    { error }                    only if something fails mid-answer
import { asc, desc, eq } from "drizzle-orm";
import { Router } from "express";
import { z } from "zod";
import { requireAuth, userIdOf } from "../auth/middleware.ts";
import { messagesLeftToday } from "../chat/daily-limit.ts";
import { answerWithFallback, isRateLimited } from "../chat/fallback.ts";
import { DAILY_MESSAGE_LIMIT, HISTORY_TURNS, MAX_QUESTION_CHARS } from "../config.ts";
import { db } from "../db/client.ts";
import { messages } from "../db/schema.ts";
import { HttpError } from "../lib/errors.ts";
import { getOwnedSpace } from "../lib/ownership.ts";
import { startSse } from "../lib/sse.ts";
import { citedSources, NOT_FOUND_ANSWER } from "../rag/answer.ts";
import { embedQuery } from "../rag/embed.ts";
import { spaceInstructions } from "../rag/instructions.ts";
import { rewriteQuestion } from "../rag/rewrite.ts";
import { searchChunks } from "../rag/search.ts";
import type { AnswerInput, HistoryTurn } from "../rag/types.ts";

export const chatRouter = Router();
chatRouter.use("/spaces/:spaceId/chat", requireAuth);
chatRouter.use("/spaces/:spaceId/messages", requireAuth);

const ChatBody = z.object({
  question: z.string().trim().min(1).max(MAX_QUESTION_CHARS),
});

/** The space's chat history, oldest first. */
chatRouter.get("/spaces/:spaceId/messages", async (req, res) => {
  const space = await getOwnedSpace(req.params.spaceId, userIdOf(req));
  const list = await db
    .select({
      id: messages.id,
      question: messages.question,
      answer: messages.answer,
      sources: messages.sources,
      createdAt: messages.createdAt,
    })
    .from(messages)
    .where(eq(messages.spaceId, space.id))
    .orderBy(asc(messages.createdAt));
  res.json({ messages: list });
});

chatRouter.post("/spaces/:spaceId/chat", async (req, res) => {
  const userId = userIdOf(req);
  const space = await getOwnedSpace(req.params.spaceId, userId);
  const { question } = ChatBody.parse(req.body);

  // ── Checks that can still answer with a normal JSON error (before streaming starts) ──
  // Daily limit per user (Q9.1)
  if ((await messagesLeftToday(userId)) === 0) {
    throw new HttpError(429, `You've used today's ${DAILY_MESSAGE_LIMIT} questions. Try again tomorrow.`);
  }

  // The last HISTORY_TURNS turns of THIS space, oldest first
  const recent = await db
    .select({ question: messages.question, answer: messages.answer })
    .from(messages)
    .where(eq(messages.spaceId, space.id))
    .orderBy(desc(messages.createdAt))
    .limit(HISTORY_TURNS);
  const history: HistoryTurn[] = recent.reverse();

  // ── From here on, the reply is an SSE stream ──
  const stream = startSse(res);
  try {
    // 1. Rewrite follow-ups so the search understands them (first message: no call)
    let rewrittenBy = "not-needed";
    const searchQuestion = await rewriteQuestion(history, question, (by) => (rewrittenBy = by));

    // 2. Embed the (rewritten) question and search this space only
    const chunks = await searchChunks(space.id, await embedQuery(searchQuestion));

    let answer = "";
    let usedInput: AnswerInput = {
      instructions: spaceInstructions(space),
      history,
      chunks,
      question, // the ORIGINAL question: the model has the history
    };

    if (chunks.length === 0) {
      // No ready documents in this space: no need to spend an LLM call
      stream.send("meta", { searchQuestion, model: null, key: null, rewrittenBy });
      answer = NOT_FOUND_ANSWER;
      stream.send("token", answer);
    } else {
      // 3. Stream the answer (Flash Lite, or Gemma if Flash Lite can't)
      const pieces = answerWithFallback(usedInput, (model, input, key) => {
        usedInput = input;
        stream.send("meta", { searchQuestion, model, key, rewrittenBy });
      });
      for await (const piece of pieces) {
        if (stream.closed) break; // the user left: stop spending tokens
        answer += piece;
        stream.send("token", piece);
      }
    }

    if (stream.closed) return; // don't save an answer nobody received

    // 4. Sources from the passages the answer cited, then save the turn
    const sources = citedSources(answer, usedInput.chunks);
    stream.send("sources", sources);

    const [saved] = await db
      .insert(messages)
      .values({ spaceId: space.id, userId, question, answer, sources })
      .returning({ id: messages.id });
    stream.send("done", { messageId: saved.id });
  } catch (err) {
    console.error("Chat failed:", err);
    // A failed answer isn't saved, so it doesn't count toward the daily limit
    stream.send("error", {
      error: isRateLimited(err)
        ? "The AI model is busy or its daily limit is reached. Please try again later."
        : "Something went wrong while answering. Please try again.",
    });
  } finally {
    stream.close();
  }
});
