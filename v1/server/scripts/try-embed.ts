// Checks task 1 (embed.ts). Run: npm run try:embed
// The first run downloads the model (~130 MB) into the cache; later runs work offline.
import { EMBED_BATCH_SIZE, EMBEDDING_DIMENSIONS } from "../src/config.ts";
import { embedPassages, embedQuery } from "../src/rag/embed.ts";
import { check, heading, summary } from "./check.ts";

const dot = (a: number[], b: number[]) => a.reduce((sum, x, i) => sum + x * b[i], 0);

// 20 passages: more than one batch of 16, so batching is really tested
const topics = [
  "Dental cover pays up to $500 per insured person per policy year, including a spouse named in the Schedule.",
  "Hospital cover has a limit of $250,000 per policy year and a $500 excess per admission.",
  "You can cancel within 14 days and receive a full refund of the premium.",
  "Claims must be sent within 90 days of the treatment, with itemised invoices.",
  "Treatment abroad is excluded, except emergencies during trips of up to 30 days.",
];
const passages = Array.from({ length: 20 }, (_, i) => `${topics[i % topics.length]} (copy ${i + 1})`);

heading(`embedPassages: ${passages.length} passages, batches of ${EMBED_BATCH_SIZE}`);
const started = Date.now();
const vectors = await embedPassages(passages);
console.log(`took ${Date.now() - started} ms`);

check("one vector per passage", vectors.length === passages.length, `got ${vectors.length}`);
check(`each vector has ${EMBEDDING_DIMENSIONS} numbers`, vectors.every((v) => v.length === EMBEDDING_DIMENSIONS));
const norm = Math.sqrt(dot(vectors[0], vectors[0]));
check("vectors are normalised (length ≈ 1)", Math.abs(norm - 1) < 0.01, `length ${norm.toFixed(4)}`);
check(
  "same order as the input (copy 1 and copy 6 are the same topic → very similar)",
  dot(vectors[0], vectors[5]) > 0.95,
  `similarity ${dot(vectors[0], vectors[5]).toFixed(3)}`,
);

heading("embedQuery: does the right passage come first?");
const question = "Is my wife covered for dental treatment?";
const q = await embedQuery(question);
check(`question vector has ${EMBEDDING_DIMENSIONS} numbers`, q.length === EMBEDDING_DIMENSIONS);
const ranked = topics
  .map((text, i) => ({ text, score: dot(q, vectors[i]) }))
  .sort((a, b) => b.score - a.score);
console.log(`"${question}"`);
for (const r of ranked) console.log(`  ${r.score.toFixed(3)}  ${r.text}`);
check("the dental passage ranks first", ranked[0].text.startsWith("Dental"));

summary();
