// Shows what text comes out of a PDF (or .txt), page by page.
// Run: npm run try:extract -- [path/to/file.pdf] [--full]
import { readFile } from "node:fs/promises";
import { extractPages } from "../src/rag/extract.ts";
import { DEFAULT_SAMPLE, heading } from "./check.ts";

const args = process.argv.slice(2);
const full = args.includes("--full");
const filePath = args.find((a) => !a.startsWith("--")) ?? DEFAULT_SAMPLE;

const file = await readFile(filePath);
const pages = await extractPages(file, filePath.toLowerCase().endsWith(".pdf") ? "pdf" : "text");

console.log(`${filePath}: ${pages.length} page(s) with text`);
for (const p of pages) {
  heading(`page ${p.page ?? "-"} · ${p.text.length} characters`);
  // Debug with the full text: a short preview can make a correct result look wrong
  console.log(full ? p.text : `${p.text.slice(0, 400)}${p.text.length > 400 ? " …(use --full)" : ""}`);
}
