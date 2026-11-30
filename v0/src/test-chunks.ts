import { loadDocuments, chunkDocuments, saveChunks } from "./chunks.ts";

import {
  CHUNK_SIZE,
  CHUNK_OVERLAP,
  DOCS_DIR,
  DATA_DIR,
  EMBEDDING_MODEL,
} from "./config.ts";

const data = await loadDocuments(DOCS_DIR);
const chunks = chunkDocuments(data, CHUNK_SIZE, CHUNK_OVERLAP);
await saveChunks(chunks, DATA_DIR, CHUNK_SIZE, CHUNK_OVERLAP, EMBEDDING_MODEL);
