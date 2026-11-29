import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

type Chunk = {
  id: string;
  source: string;
  text: string;
};

type Doc = {
  source: string;
  text: string;
};

const chunkSize = 800;
const chunkOverlap = 150;

const DOCS_DIR = path.join(import.meta.dirname, "..", "docs");
const DATA_DIR = path.join(import.meta.dirname, "..", "data");
await mkdir(DATA_DIR, { recursive: true });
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

// const data = await loadDocuments(DOCS_DIR);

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
// const chunkData = chunkDocuments(data, chunkSize, chunkOverlap);

const writeInJSON = async () => {
  const documentHeader = {
    model: "Xenova/bge-small-en-v1.5",
    chunkSize,
    chunkOverlap,
    createdAt: new Date().toISOString(),
    totalChunks: chunkData.length,
  };

  const finalAppend = { ...documentHeader, chunks: chunkData };
  const jsonString = JSON.stringify(finalAppend, null, 2);
  const dataJSON = path.join(DATA_DIR, "chunks.json");
  await writeFile(dataJSON, jsonString, "utf8");
};
await writeInJSON();
