// Rewrites follow-up questions for the search.
// The search only sees the text it's given. "What about my wife?" says nothing
// about dental, so it would find the wrong chunks. A small, cheap LLM call turns it
// into "Is my wife covered for dental treatment?" BEFORE embedding and searching.
// Runs on Gemma (14,400 calls/day), so Flash Lite's 500/day are kept for answers.
// REWRITE_CHAIN is tried in order: Gemma 31B → Gemma 26B. No Flash Lite (kept for answers).
// A model that fails (HTTP 503, or no reply in time) is skipped for REWRITE_COOLDOWN_MS
// (a "circuit breaker": stop calling what's known to be down), then tried again.
// If both fail: search with the previous question + the new one (see the end).
import { ThinkingLevel } from "@google/genai";
import { REWRITE_CHAIN, REWRITE_COOLDOWN_MS } from "../config.ts";
import { ai } from "./gemini.ts";
import type { HistoryTurn } from "./types.ts";

const MAX_ANSWER_CHARS = 300; // the rewrite only needs the topic, not the whole answer

// The circuit breaker: model → time until which it's skipped. Not in the map = fine to try.
const skipUntil = new Map<string, number>();

/**
 * Who produced the search question: a model id, "not-needed" (first message, no history)
 * or "previous-question" (both Gemmas failed, so the previous question was put in front).
 */
export type RewrittenBy = string;

export async function rewriteQuestion(
  history: HistoryTurn[],
  question: string,
  onRewritten?: (by: RewrittenBy) => void, // optional: the chat route reports it to the UI in dev mode
): Promise<string> {
  // First message of a chat: nothing to rewrite, and it saves an LLM call
  if (history.length === 0) {
    onRewritten?.("not-needed");
    return question;
  }

  const conversation = history
    .map((turn) => {
      const answer =
        turn.answer.length > MAX_ANSWER_CHARS ? `${turn.answer.slice(0, MAX_ANSWER_CHARS)}…` : turn.answer;
      return `User: ${turn.question}\nAssistant: ${answer}`;
    })
    .join("\n");

  // Rules go at the top of the message, not in systemInstruction: Gemma may reject it
  const prompt = `Rewrite the latest question so it can be understood WITHOUT the conversation.
Rules:
- Write ONE standalone question that keeps the user's meaning.
- Replace words like "it", "that", "they" or "what about X" with what they refer to in the conversation.
- Do not answer the question. Do not add new facts.
- If the question already makes sense on its own, return it unchanged.
- Reply with the question only: no quotes, no explanation.

Conversation:
${conversation}

Latest question: ${question}`;

  // If every model is in its cool-down, try them all anyway rather than not rewriting
  const allSkipped = REWRITE_CHAIN.every(({ model }) => Date.now() < (skipUntil.get(model) ?? 0));

  for (const { model, timeoutMs } of REWRITE_CHAIN) {
    if (!allSkipped && Date.now() < (skipUntil.get(model) ?? 0)) continue; // known to be down
    try {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          temperature: 0,
          maxOutputTokens: 100,
          abortSignal: AbortSignal.timeout(timeoutMs), // give up instead of hanging
          // No "thinking": Gemma 4 thinks by default and spends all 100 tokens on it,
          // which leaves an empty reply (checked 2026-12-15). MINIMAL works for Gemma and Gemini.
          thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
        },
      });
      const rewritten = (response.text ?? "")
        .trim()
        .split("\n")[0] // one line only, in case the model adds an explanation
        .replace(/^["'“”]+|["'“”]+$/g, "")
        .trim();
      if (rewritten) {
        skipUntil.delete(model); // it works (again)
        onRewritten?.(model);
        return rewritten;
      }
    } catch (err) {
      skipUntil.set(model, Date.now() + REWRITE_COOLDOWN_MS);
      console.warn(
        `Question rewrite with ${model} failed (${describeError(err, timeoutMs)}); ` +
          `skipping it for ${REWRITE_COOLDOWN_MS / 60_000} minutes`,
      );
    }
  }

  // Both Gemmas failed. A failed rewrite must never break the chat, and we don't spend a
  // Flash Lite call on it. "What about my wife?" alone says nothing about dental, so search
  // with the previous question in front: "Am I covered for dental? What about my wife?"
  // Only the SEARCH sees this; the answer still gets the original question + history.
  const previous = history[history.length - 1].question; // history is oldest first
  onRewritten?.("previous-question");
  return `${previous} ${question}`;
}

function describeError(err: unknown, timeoutMs: number): string {
  if (err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError")) return `no reply within ${timeoutMs} ms`;
  const status = (err as { status?: number })?.status;
  if (status) return `HTTP ${status}`;
  return err instanceof Error ? err.message.slice(0, 200) : String(err);
}
