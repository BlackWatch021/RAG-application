// ─────────────────────────────────────────────────────────────────────────────
// YOUR TASK 5 (≈1 h): rewrite follow-up questions for the search
// Test it: npm run try:rewrite
// ─────────────────────────────────────────────────────────────────────────────
// The search only sees the text it's given. "What about my wife?" says nothing
// about dental, so it would find the wrong chunks. A small, cheap LLM call turns it
// into "Is my wife covered for dental treatment?" BEFORE embedding and searching.
// Runs on Gemma (14,400 calls/day), so Flash Lite's 500/day are kept for answers.
import { REWRITE_MODEL } from "../config.ts";
import { ai } from "./gemini.ts";
import type { HistoryTurn } from "./types.ts";

export async function rewriteQuestion(history: HistoryTurn[], question: string): Promise<string> {
  // TODO 1: no history (the first message of a chat) → return the question unchanged.
  //         Nothing to rewrite, and it saves an LLM call.
  //
  // TODO 2: turn the history into text, oldest first:
  //           User: Am I covered for dental?
  //           Assistant: Yes, up to $500 per year...
  //         Tip: cut each answer to ~300 characters. The rewrite only needs the topic,
  //         and Gemma's limit is 16K tokens per minute.
  //
  // TODO 3: write the prompt. Put the rules at the TOP of the message (not in
  //         systemInstruction: Gemma models may reject it). Rules to include:
  //           - Rewrite the latest question into ONE standalone question that makes
  //             sense without the conversation.
  //           - Keep the user's meaning. Don't answer it. Don't add new facts.
  //           - If it's already standalone, return it unchanged.
  //           - Reply with the question only: no quotes, no explanation.
  //         Then the conversation, then "Latest question: …".
  //
  // TODO 4: call the model:
  //           const response = await ai.models.generateContent({
  //             model: REWRITE_MODEL,
  //             contents: prompt,
  //             config: { temperature: 0, maxOutputTokens: 100 },
  //           });
  //         temperature 0 = no creativity: the same input gives the same rewrite.
  //
  // TODO 5: clean response.text (trim, remove surrounding quotes). If it's empty, or the
  //         call throws, return the ORIGINAL question: a failed rewrite must never break
  //         the chat (the answer is just a bit less precise).
  throw new Error("TODO: rewriteQuestion (src/rag/rewrite.ts, task 5)");
}
