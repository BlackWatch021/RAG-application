import "dotenv/config";
import { INDEX_FILE } from "./config.ts";
import { embedQuery } from "./embed.ts";
import { loadIndex, search } from "./vectorStore.ts";
import { answerQuestion } from "./llm.ts";

const question = process.argv.slice(2).join(" ");
if (question === "") {
  console.log(
    `Question can't be empty: "Usage: npm run ask -- "your question"`,
  );
  process.exit(1);
} else {
  const index = await loadIndex(INDEX_FILE);
  const questionVector = await embedQuery(question);
  const results = search(index, questionVector, 3);

  const answer = await answerQuestion(question, results);
  console.log("\nAnswer:\n" + answer);

  // Show which chunk each [n] in the answer refers to
  console.log("\nSources:");
  results.forEach((result, i) => {
    console.log(`[${i + 1}] ${result.chunk.id}  (score ${result.score.toFixed(3)})`);
  });
}
