import { readdir, readFile } from "node:fs/promises";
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
const loadDocuments = async (folderPath: string) => {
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

const data = await loadDocuments(DOCS_DIR);

const chunkText = (text: string, size: number, overlap: number): string[] => {
  return [];
};

const chunkDocuments = (
  docs: Doc[],
  size: number,
  overlap: number,
): Chunk[] => {
  docs.map((el) => {
    let chunks = chunkText(el.text, size, overlap);
    console.log("Formatted chukns", chunks);
  });

  return [];
};

const chunkData = chunkDocuments(data, chunkSize, chunkOverlap);

const now = new Date();
const documentHeader = {
  chunkSize,
  chunkOverlap,
  createdAt: new Date().toLocaleString(),
  totalChunks: chunkDocuments.length,
};
