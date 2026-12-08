import "dotenv/config";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { INDEX_FILE } from "../src/config.ts";
import { embedQuery } from "../src/embed.ts";
import { loadIndex, search } from "../src/vectorStore.ts";
import { answerQuestion } from "../src/llm.ts";

type EvalQuestion = {
  question: string;
  expectedSources: string[]; // empty = not in the docs
  mustContain: string[];
};

const QUESTIONS_FILE = path.join(import.meta.dirname, "questions.json");
const TOP_K = 3;
const checkAnswers = process.argv.includes("--answers"); // only call Gemini when asked
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Load the questions and the index once
const fileContent = await readFile(QUESTIONS_FILE, "utf-8");
const questionBank: EvalQuestion[] = JSON.parse(fileContent);
const index = await loadIndex(INDEX_FILE);

let answerable = 0; // questions that HAVE an expected source
let hits = 0; // ...where search found it in the top 3
let answerPasses = 0; // answers that contained all the mustContain words

for (const q of questionBank) {
  const questionVector = await embedQuery(q.question);
  const results = search(index, questionVector, TOP_K);
  const foundSources = results.map((result) => result.chunk.source);

  console.log(`\n${q.question}`);

  // 1) Retrieval check: did search bring a chunk from the right file?
  if (q.expectedSources.length > 0) {
    answerable++;
    const hit = foundSources.some((source) => q.expectedSources.includes(source));
    if (hit) hits++;
    console.log(`  ${hit ? "✅" : "❌"} search  → ${foundSources.join(", ")}`);
  } else {
    console.log(`  ➖ search  → ${foundSources.join(", ")} (not in docs, skipped)`);
  }

  // 2) Answer check (optional, uses Gemini)
  if (checkAnswers) {
    const answer = await answerQuestion(q.question, results);
    const text = answer.toLowerCase().replaceAll("’", "'"); // Gemini sometimes uses curly ’
    const pass = q.mustContain.every((word) => text.includes(word.toLowerCase()));
    if (pass) answerPasses++;
    console.log(`  ${pass ? "✅" : "❌"} answer  (needs: ${q.mustContain.join(", ")})`);
    if (!pass) console.log(`     got: ${answer.replaceAll("\n", " ")}`);

    await sleep(4500); // free tier allows 15 requests/minute
  }
}

// Summary
const percent = (part: number, total: number) => Math.round((part / total) * 100);
console.log("\n--- Summary ---");
console.log(`Retrieval: ${hits}/${answerable} (${percent(hits, answerable)}%)`);
if (checkAnswers) {
  const total = questionBank.length;
  console.log(`Answers:   ${answerPasses}/${total} (${percent(answerPasses, total)}%)`);
}
