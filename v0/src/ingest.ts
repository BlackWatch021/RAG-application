import { embedDocuments } from "./embed.ts";
import { loadDocuments, chunkDocuments, saveChunks } from "./chunks.ts";

import {
  CHUNK_SIZE,
  CHUNK_OVERLAP,
  DOCS_DIR,
  DATA_DIR,
  EMBEDDING_MODEL,
} from "./config.ts";
import type { IndexedChunk } from "./types.ts";

const data = await loadDocuments(DOCS_DIR);
const chunks = chunkDocuments(data, CHUNK_SIZE, CHUNK_OVERLAP);

const chunksWithVector: IndexedChunk[] = [];

for (let i = 0; i < chunks.length; i++) {
  const vector = await embedDocuments([chunks[i].text]);
  chunksWithVector.push({ ...chunks[0], vector: [...vector[0]] });
}

await saveChunks(
  chunksWithVector,
  DATA_DIR,
  CHUNK_SIZE,
  CHUNK_OVERLAP,
  EMBEDDING_MODEL,
);

console.log(
  `\Indexed ${chunksWithVector.length} chunks from ${data.length} files`,
);
