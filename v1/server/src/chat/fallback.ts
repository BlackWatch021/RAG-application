// What happens when the LLM fails (DESIGN.md Q9.2, Q10.3):
//   1. Flash Lite with the full prompt.
//   2. If its limit is reached (HTTP 429) and a backup key is set: Flash Lite again, same
//      full prompt, on the backup key. Every call carries the whole prompt, so switching
//      keys changes nothing for the conversation. (Not for 503/timeouts: then the model
//      itself is busy, and another key wouldn't help.)
//   3. If it still fails BEFORE writing anything (quota used up, overloaded, timeout):
//      Gemma with a lean prompt (less history, fewer chunks: Gemma allows 16K tokens/min).
//   4. If Gemma says "too many requests": wait 2 s, 4 s, 8 s and try again.
// Once text has started streaming, we can't switch models mid-answer, so errors then go up.
import { ApiError } from "@google/genai";
import {
  ANSWER_MODEL,
  FALLBACK_ANSWER_MODEL,
  LEAN_HISTORY_TURNS,
  LEAN_TOP_K,
  LLM_RETRY_DELAYS_MS,
} from "../config.ts";
import { streamAnswer } from "../rag/answer.ts";
import { backupAi } from "../rag/gemini.ts";
import type { AnswerInput } from "../rag/types.ts";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Errors worth retrying or falling back on: rate limits, overload, network trouble. */
export function isTemporaryLlmError(err: unknown): boolean {
  if (err instanceof ApiError) return err.status === 429 || err.status >= 500;
  if (err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError")) return true;
  return err instanceof TypeError; // fetch failed: network problem
}

export function isRateLimited(err: unknown): boolean {
  return err instanceof ApiError && err.status === 429;
}

/** A smaller prompt for Gemma: the last turn only and the best 3 chunks. */
function leanInput(input: AnswerInput): AnswerInput {
  return {
    ...input,
    history: input.history.slice(-LEAN_HISTORY_TURNS),
    chunks: input.chunks.slice(0, LEAN_TOP_K),
  };
}

/**
 * Streams the answer, falling back to Gemma if Flash Lite can't answer.
 * `onModel` reports which model (and which chunks) the answer is really using,
 * so citations are mapped against the right list, and which API key it's on.
 */
export async function* answerWithFallback(
  input: AnswerInput,
  onModel: (model: string, usedInput: AnswerInput, key: "main" | "backup") => void,
): AsyncGenerator<string> {
  let started = false;

  try {
    onModel(ANSWER_MODEL, input, "main");
    for await (const piece of streamAnswer(input, ANSWER_MODEL)) {
      started = true;
      yield piece;
    }
    return;
  } catch (err) {
    if (started || !isTemporaryLlmError(err)) throw err;
    if (!(isRateLimited(err) && backupAi)) {
      // Not a reached limit (or no backup key): straight to Gemma
      console.warn(`${ANSWER_MODEL} failed (${describe(err)}); falling back to ${FALLBACK_ANSWER_MODEL}`);
    } else {
      // Same model, same full prompt, other key
      console.warn(`${ANSWER_MODEL} limit reached on the main key; trying the backup key`);
      try {
        onModel(ANSWER_MODEL, input, "backup");
        for await (const piece of streamAnswer(input, ANSWER_MODEL, backupAi)) {
          started = true;
          yield piece;
        }
        return;
      } catch (backupErr) {
        // Any failure before the first word (even a wrong backup key) still gets Gemma
        if (started) throw backupErr;
        console.warn(`${ANSWER_MODEL} on the backup key failed (${describe(backupErr)}); falling back to ${FALLBACK_ANSWER_MODEL}`);
      }
    }
  }

  const lean = leanInput(input);
  for (let attempt = 0; ; attempt++) {
    try {
      onModel(FALLBACK_ANSWER_MODEL, lean, "main");
      for await (const piece of streamAnswer(lean, FALLBACK_ANSWER_MODEL)) {
        started = true;
        yield piece;
      }
      return;
    } catch (err) {
      const canRetry = !started && isTemporaryLlmError(err) && attempt < LLM_RETRY_DELAYS_MS.length;
      if (!canRetry) throw err;
      console.warn(`${FALLBACK_ANSWER_MODEL} failed (${describe(err)}); retrying in ${LLM_RETRY_DELAYS_MS[attempt]} ms`);
      await sleep(LLM_RETRY_DELAYS_MS[attempt]);
    }
  }
}

function describe(err: unknown): string {
  if (err instanceof ApiError) return `HTTP ${err.status}`;
  return err instanceof Error ? err.message.slice(0, 120) : String(err);
}
