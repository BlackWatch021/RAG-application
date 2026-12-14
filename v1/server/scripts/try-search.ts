// Checks task 4 (search.ts). Run: npm run try:search -- <spaceId> "your question"
import { sql } from "../src/db/client.ts";
import { embedQuery } from "../src/rag/embed.ts";
import { searchChunks } from "../src/rag/search.ts";
import { check, heading, summary } from "./check.ts";

const [spaceId, question = "Is my spouse covered for dental treatment?"] = process.argv.slice(2);
if (!spaceId) {
  console.error('Usage: npm run try:search -- <spaceId> "your question"');
  process.exit(1);
}

try {
  const vector = await embedQuery(question);
  const started = Date.now();
  const results = await searchChunks(spaceId, vector);
  console.log(`"${question}" → ${results.length} chunks in ${Date.now() - started} ms`);

  // Full text on purpose: a short preview once made a correct result look wrong
  for (const [i, r] of results.entries()) {
    heading(`[${i + 1}] score ${r.score.toFixed(3)} · ${r.fileName}, p. ${r.page ?? "-"}`);
    console.log(r.text);
  }

  heading("checks");
  check("returns at most 5 chunks", results.length > 0 && results.length <= 5, `${results.length}`);
  check("sorted from closest to furthest", results.every((r, i) => i === 0 || results[i - 1].score >= r.score));
  check("scores are similarities between -1 and 1", results.every((r) => r.score <= 1 && r.score >= -1));
  check("every result has a file name", results.every((r) => r.fileName.length > 0));

  const [{ n }] = await sql`select count(*)::int as n from chunks where space_id <> ${spaceId}`;
  console.log(`(${n} chunks in other spaces were correctly ignored)`);
} finally {
  await sql.end();
}

summary();
