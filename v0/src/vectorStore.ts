import { mkdir, readFile, writeFile } from "node:fs/promises";
import type { VectorIndex } from "./types.ts";
import path from "node:path";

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
