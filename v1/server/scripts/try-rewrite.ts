// Checks task 5 (rewrite.ts). Run: npm run try:rewrite
// Makes 3 Gemma calls (the first case must make none).
import { rewriteQuestion } from "../src/rag/rewrite.ts";
import type { HistoryTurn } from "../src/rag/types.ts";
import { check, heading, summary } from "./check.ts";

const history: HistoryTurn[] = [
  {
    question: "Am I covered for dental?",
    answer:
      "Yes. Dental cover pays up to $500 per insured person per policy year if the Dental Extra option is in your Schedule [1]. Check-ups are covered twice a year [1].",
  },
];

heading("1. first message (no history): returned unchanged, no LLM call");
const first = await rewriteQuestion([], "Am I covered for dental?");
console.log(`→ ${first}`);
check("unchanged", first === "Am I covered for dental?");

heading("2. follow-up that depends on the history");
const followUp = await rewriteQuestion(history, "What about my wife?");
console.log(`→ ${followUp}`);
check("mentions dental", /dental/i.test(followUp));
check("mentions the wife/spouse", /wife|spouse|partner/i.test(followUp));
check("is a single line", !followUp.includes("\n"));

heading("3. another follow-up");
const waiting = await rewriteQuestion(history, "Is there a waiting period for that?");
console.log(`→ ${waiting}`);
check("mentions dental", /dental/i.test(waiting));

heading("4. already standalone: should stay (almost) the same");
const standalone = await rewriteQuestion(history, "How do I cancel my policy?");
console.log(`→ ${standalone}`);
check("still about cancelling", /cancel/i.test(standalone));
check("didn't drag dental into it", !/dental/i.test(standalone));

summary();
