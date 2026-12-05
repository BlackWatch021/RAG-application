import { INDEX_FILE } from "./config.ts";
import { embedQuery } from "./embed.ts";
import { loadIndex, search } from "./vectorStore.ts";

const question = process.argv.slice(2).join(" ");
if (question === "") {
  console.log(
    `Question can't be empty: "Usage: npm run ask -- "your question"`,
  );
  process.exit(1);
} else {
  console.log({ question });

  const index = await loadIndex(INDEX_FILE);
  const questionVector = await embedQuery(question);
  const results = search(index, questionVector, 3);

  for (let i = 0; i < results.length; i++) {
    console.log(`${results[i].score.toFixed(3)}  ${results[i].chunk.id}`);
    console.log(results[i].chunk.text.slice(0, 150), "\n");
  }
}
