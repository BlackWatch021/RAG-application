import { embedDocuments } from "./embed.ts";
import { loadDocuments, chunkDocuments } from "./chunks.ts";

import {
  CHUNK_SIZE,
  CHUNK_OVERLAP,
  DOCS_DIR,
  EMBEDDING_MODEL,
  INDEX_FILE,
} from "./config.ts";
import type { IndexedChunk } from "./types.ts";
import { saveIndex } from "./vectorStore.ts";

const data = await loadDocuments(DOCS_DIR);
const chunks = chunkDocuments(data, CHUNK_SIZE, CHUNK_OVERLAP);

const chunksWithVector: IndexedChunk[] = [];
for (let i = 0; i < chunks.length; i++) {
  const vector = await embedDocuments([chunks[i].text]);
  chunksWithVector.push({ ...chunks[i], vector: vector[0] });
}

const documentHeader = {
  model: EMBEDDING_MODEL,
  chunkSize: CHUNK_SIZE,
  chunkOverlap: CHUNK_OVERLAP,
  createdAt: new Date().toISOString(),
  totalChunks: chunks.length,
};

await saveIndex({ ...documentHeader, chunks: chunksWithVector }, INDEX_FILE);

console.log(
  `Indexed ${chunksWithVector.length} chunks from ${data.length} files`,
);
