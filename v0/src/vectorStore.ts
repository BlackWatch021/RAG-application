import { mkdir, readFile, writeFile } from "node:fs/promises";
import type { IndexedChunk, VectorIndex } from "./types.ts";
import path from "node:path";

export type SearchResult = { chunk: IndexedChunk; score: number };

const dotProduct = (a: number[], b: number[]): number => {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += a[i] * b[i];
  return sum;
};

export const saveIndex = async (
  index: VectorIndex,
  filePath: string,
): Promise<void> => {
  await mkdir(path.dirname(filePath), { recursive: true });
  const vectorJSON = JSON.stringify(index, null, 2);
  await writeFile(filePath, vectorJSON, "utf8");
};

export const loadIndex = async (filePath: string): Promise<VectorIndex> => {
  const fileContent = await readFile(filePath, "utf-8");
  const data = JSON.parse(fileContent);
  return data;
};

export const search = (
  index: VectorIndex,
  questionVector: number[],
  k: number,
): SearchResult[] => {
  return index.chunks
    .map((chunk) => ({
      chunk,
      score: dotProduct(questionVector, chunk.vector),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, k);
};
