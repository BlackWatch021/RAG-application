// The Gemini clients, shared by rewrite.ts and answer.ts.
// This is the only place that knows the API keys.
import { GoogleGenAI } from "@google/genai";
import { env } from "../env.ts";

export const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });

// A second key, only for when the main key's Flash Lite limit is reached (prototype only).
// null when GEMINI_API_KEY_BACKUP isn't set: then that step is simply skipped.
export const backupAi = env.GEMINI_API_KEY_BACKUP ? new GoogleGenAI({ apiKey: env.GEMINI_API_KEY_BACKUP }) : null;
