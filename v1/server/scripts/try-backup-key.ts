// Checks that GEMINI_API_KEY_BACKUP works, without waiting for the main key's limit.
// Run: npm run try:backup
// Makes 1 Flash Lite call on the BACKUP key. Never prints the key.
import { ANSWER_MODEL } from "../src/config.ts";
import { streamAnswer } from "../src/rag/answer.ts";
import { backupAi } from "../src/rag/gemini.ts";
import { check, heading, summary } from "./check.ts";

heading(`${ANSWER_MODEL} on the backup key`);
if (!backupAi) {
  console.log("GEMINI_API_KEY_BACKUP is empty in .env: the backup step is turned off.");
  process.exit(0);
}

const input = {
  instructions: "Be brief.",
  history: [],
  question: "Is my wife covered for dental?",
  chunks: [
    {
      id: 1,
      documentId: "test",
      fileName: "policy.pdf",
      page: 2,
      chunkIndex: 0,
      score: 1,
      text: "Dental Extra option: covers the policyholder and their spouse, up to $500 per person per year.",
    },
  ],
};

try {
  let answer = "";
  for await (const piece of streamAnswer(input, ANSWER_MODEL, backupAi)) answer += piece;
  console.log(`→ ${answer}`);
  check("the backup key answered", answer.length > 0);
  check("the answer cites [1]", answer.includes("[1]"));
} catch (err) {
  const status = (err as { status?: number })?.status;
  check("the backup key answered", false, status ? `HTTP ${status}` : String(err).slice(0, 150));
}
summary();
