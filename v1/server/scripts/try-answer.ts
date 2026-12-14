// Checks task 6 (answer.ts): the full ask flow without HTTP.
// Run: npm run try:answer -- <spaceId> "your question"
// Makes 1 Flash Lite call (+1 Gemma call with --followup).
import { eq } from "drizzle-orm";
import { db, sql } from "../src/db/client.ts";
import { spaces } from "../src/db/schema.ts";
import { buildPrompt, NOT_FOUND_ANSWER, streamAnswer } from "../src/rag/answer.ts";
import { embedQuery } from "../src/rag/embed.ts";
import { spaceInstructions } from "../src/rag/instructions.ts";
import { rewriteQuestion } from "../src/rag/rewrite.ts";
import { searchChunks } from "../src/rag/search.ts";
import type { HistoryTurn } from "../src/rag/types.ts";
import { check, heading, summary } from "./check.ts";

const args = process.argv.slice(2);
const followUp = args.includes("--followup");
const [spaceId, question = "Is my spouse covered for dental treatment?"] = args.filter((a) => !a.startsWith("--"));
if (!spaceId) {
  console.error('Usage: npm run try:answer -- <spaceId> "your question" [--followup]');
  process.exit(1);
}

// With --followup, pretend there was an earlier turn about dental cover
const history: HistoryTurn[] = followUp
  ? [{ question: "Am I covered for dental?", answer: "Yes, up to $500 per policy year [1]." }]
  : [];

try {
  const [space] = await db.select().from(spaces).where(eq(spaces.id, spaceId));
  if (!space) throw new Error(`Space ${spaceId} not found`);

  const searchQuestion = await rewriteQuestion(history, question);
  if (searchQuestion !== question) console.log(`Rewritten for search: "${searchQuestion}"`);

  const chunks = await searchChunks(spaceId, await embedQuery(searchQuestion));
  const input = { instructions: spaceInstructions(space), history, chunks, question };

  heading("the prompt");
  const prompt = buildPrompt(input);
  console.log(`SYSTEM:\n${prompt.systemInstruction}\n\nUSER:\n${prompt.contents}`);

  heading("the answer (streamed)");
  let answer = "";
  let pieces = 0;
  for await (const piece of streamAnswer(input)) {
    process.stdout.write(piece);
    answer += piece;
    pieces++;
  }
  console.log(`\n\n(${pieces} pieces)`);

  heading("checks");
  check("the prompt contains the space's instructions", prompt.systemInstruction.includes(spaceInstructions(space)));
  check("the passages are numbered [1] … [n]", chunks.every((_, i) => prompt.contents.includes(`[${i + 1}]`)));
  check("the prompt contains the question", prompt.contents.includes(question));
  check("the answer arrived in several pieces (streaming)", pieces > 1, `${pieces}`);
  const cites = /\[\d+\]/.test(answer);
  const refused = answer.replace(/’/g, "'").includes(NOT_FOUND_ANSWER);
  check("the answer cites passages, or says it doesn't know", cites || refused);
} finally {
  await sql.end();
}

summary();
