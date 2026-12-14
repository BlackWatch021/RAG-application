// The one Gemini client, shared by rewrite.ts and answer.ts.
// This is the only place that knows the API key.
import { GoogleGenAI } from "@google/genai";
import { env } from "../env.ts";

export const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
