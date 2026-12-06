import Anthropic from "@anthropic-ai/sdk";
import type { SearchResult } from "./vectorStore.ts";

const client = new Anthropic();

const SYSTEM_PROMPT = `You are a support assistant for Quillbyte.
Answer the question using ONLY the numbered context passages.
- After each fact, cite the passage like [1] or [2].
- If the context does not contain the answer, say "I don't know based on the documents." Do not guess.
- Keep the answer short and clear.`;

export const answerQuestion = async (
  question: string,
  results: SearchResult[],
): Promise<string> => {
  let contextString = "";
  let tempArr: string[] = [];
  results.forEach((el, index) => {
    tempArr[index] = `[${index + 1}] (${el.chunk.source})\n${el.chunk.text}`;
  });
  contextString = tempArr.join("\n\n");
  // TODO 2: build the user message:
  //   `Context:\n${context}\n\nQuestion: ${question}`
  const userMessage = `Context:\n${contextString}\n\nQuestion:${question}`;

  console.log({ contextString, userMessage });
  // TODO 3: call Claude (this part is real code, use it as is):
  const response = await client.beta.messages.create({
    model: "claude-sonnet-5-5",
    max_tokens: 2000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "low" },
    system: SYSTEM_PROMPT,
    messages: [{ role: "user", content: userMessage }],
  });

  // TODO 4: if response.stop_reason === "refusal", return "Sorry, I can't answer that."
  if (response.stop_reason === "refusal") {
    return "Sorry, something is wrong with the model, can't answer it right now.";
  }

  // TODO 5: get the text out (real code):
  return response.content
    .filter((block) => block.type === "text")
    .map((block) => block.text)
    .join("");
};
