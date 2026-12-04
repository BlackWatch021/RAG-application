export type Chunk = {
  id: string;
  source: string;
  text: string;
};

export type Doc = {
  source: string;
  text: string;
};

// A chunk + its vector
export type IndexedChunk = Chunk & { vector: number[] };

// The whole index.json file
export type VectorIndex = {
  model: string;
  chunkSize: number;
  chunkOverlap: number;
  createdAt: string;
  totalChunks: number;
  chunks: IndexedChunk[];
};
