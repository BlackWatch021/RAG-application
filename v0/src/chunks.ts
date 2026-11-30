import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import type { Chunk, Doc } from "./types.ts";

export const loadDocuments = async (folderPath: string) => {
  try {
    // 1. Get files in the folder
    const entries = await readdir(folderPath);
    const files = entries
      .filter((file: string) => path.extname(file).toLowerCase() === ".md")
      .sort();

    const fileContent = await Promise.all(
      files.map(async (file: string) => {
        const fullPath = path.join(folderPath, file);
        const content = await readFile(fullPath, "utf8");
        return { source: file, text: content };
      }),
    );

    return fileContent;
  } catch (error) {
    throw new Error(`Failed to load the documents from ${folderPath}`, {
      cause: error,
    });
  }
};

export const chunkText = (
  text: string,
  size: number,
  overlap: number,
): string[] => {
  let start = 0;

  let chunks: string[] = [];

  if (overlap >= size) throw new Error("Overlap is bigger than chunks size");
  while (text.length - start > size) {
    chunks.push(text.slice(start, start + size));
    start = start + size - overlap;
  }
  if (start < text.length) {
    chunks.push(text.slice(start));
  }
  return chunks;
};

export const chunkDocuments = (
  docs: Doc[],
  size: number,
  overlap: number,
): Chunk[] => {
  let dividedArray: Chunk[] = [];
  docs.map((doc) => {
    let chunks = chunkText(doc.text, size, overlap);
    chunks.map((text, index) => {
      dividedArray.push({
        id: doc.source + `#${index}`,
        source: doc.source,
        text: text,
      });
    });
  });

  return dividedArray;
};

export const saveChunks = async (
  chunks: Chunk[],
  folder: string,
  chunkSize: number,
  chunkOverlap: number,
  model: string,
) => {
  await mkdir(folder, { recursive: true });
  const documentHeader = {
    model,
    chunkSize,
    chunkOverlap,
    createdAt: new Date().toISOString(),
    totalChunks: chunks.length,
  };

  const finalAppend = { ...documentHeader, chunks: chunks };
  const jsonString = JSON.stringify(finalAppend, null, 2);
  const dataJSON = path.join(folder, "chunks.json");
  await writeFile(dataJSON, jsonString, "utf8");
};
