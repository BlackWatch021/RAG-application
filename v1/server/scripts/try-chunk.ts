// Checks task 2 (chunk.ts). Run: npm run try:chunk -- [path/to/file.pdf]
import { readFile } from "node:fs/promises";
import { CHUNK_OVERLAP, CHUNK_SIZE } from "../src/config.ts";
import { chunkPages, chunkText } from "../src/rag/chunk.ts";
import { extractPages } from "../src/rag/extract.ts";
import { check, DEFAULT_SAMPLE, heading, summary } from "./check.ts";

const filePath = process.argv[2] ?? DEFAULT_SAMPLE;

heading("chunkText on a made-up 2,000-character text");
const text = "abcdefghij".repeat(200);
const pieces = chunkText(text);
check("3 chunks (0–800, 650–1450, 1300–2000)", pieces.length === 3, `got ${pieces.length}`);
check(`no chunk longer than ${CHUNK_SIZE}`, pieces.every((p) => p.length <= CHUNK_SIZE));
check(
  `chunks overlap by ${CHUNK_OVERLAP} characters`,
  pieces[0]?.slice(-CHUNK_OVERLAP) === pieces[1]?.slice(0, CHUNK_OVERLAP),
);

heading(`chunkPages on ${filePath}`);
const pages = await extractPages(await readFile(filePath), filePath.endsWith(".pdf") ? "pdf" : "text");
const drafts = chunkPages(pages);
console.log(`${pages.length} pages → ${drafts.length} chunks`);
for (const p of pages) {
  const n = drafts.filter((d) => d.page === p.page).length;
  console.log(`  page ${p.page ?? "-"}: ${p.text.length} chars → ${n} chunks`);
}

check("at least one chunk per page", pages.every((p) => drafts.some((d) => d.page === p.page)));
check("chunkIndex counts 0, 1, 2 … across the whole document", drafts.every((d, i) => d.chunkIndex === i));
check("every chunk has the page it came from", drafts.every((d) => pages.some((p) => p.page === d.page)));
check(`no chunk longer than ${CHUNK_SIZE}`, drafts.every((d) => d.text.length <= CHUNK_SIZE));
check("no empty chunks", drafts.every((d) => d.text.trim().length > 0));

heading("first 2 chunks (full text)");
for (const d of drafts.slice(0, 2)) console.log(`#${d.chunkIndex} · page ${d.page}\n${d.text}\n`);

summary();
