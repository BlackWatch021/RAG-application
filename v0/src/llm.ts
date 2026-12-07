import { GoogleGenAI } from "@google/genai";
import { LLM_MODEL } from "./config.ts";
import type { SearchResult } from "./vectorStore.ts";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const SYSTEM_PROMPT = `You are a support assistant for Quillbyte.
Answer the question using ONLY the numbered context passages.
- After each fact, cite the passage like [1] or [2].
- If the context does not contain the answer, say "I don't know based on the documents." Do not guess.
- Keep the answer short and clear.`;

export const answerQuestion = async (
  question: string,
  results: SearchResult[],
): Promise<string> => {
  // Number the chunks [1], [2], [3] so the model can cite them
  const context = results
    .map((result, i) => `[${i + 1}] (${result.chunk.source})\n${result.chunk.text}`)
    .join("\n\n");
  const userMessage = `Context:\n${context}\n\nQuestion: ${question}`;

  const response = await ai.models.generateContent({
    model: LLM_MODEL,
    contents: userMessage,
    config: {
      systemInstruction: SYSTEM_PROMPT,
      maxOutputTokens: 1000,
    },
  });

  if (!response.text) {
    return "Sorry, something is wrong with the model, can't answer it right now.";
  }
  return response.text;
};
