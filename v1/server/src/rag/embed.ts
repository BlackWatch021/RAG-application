// ─────────────────────────────────────────────────────────────────────────────
// YOUR TASK 1 (≈30 min): embeddings in batches
// Test it: npm run try:embed
// ─────────────────────────────────────────────────────────────────────────────
// The same local model as v0 (bge-small, 384 numbers per text), with one change:
// v0 embedded everything in ONE model call. A 100-page policy has ~460 chunks;
// doing them all at once needs a lot of RAM (bad on a 1 GB server), and one call
// per chunk is slow. So we embed EMBED_BATCH_SIZE (16) chunks per call.
import { pipeline, type FeatureExtractionPipeline } from "@huggingface/transformers";
import { EMBED_BATCH_SIZE, EMBEDDING_MODEL, QUERY_PREFIX } from "../config.ts";

let extractor: FeatureExtractionPipeline | null = null;

/** Loads the model once and keeps it in memory (same as v0). Done for you. */
async function getExtractor(): Promise<FeatureExtractionPipeline> {
  if (extractor === null) {
    extractor = await pipeline("feature-extraction", EMBEDDING_MODEL);
  }
  return extractor;
}

/** Embeds chunk texts, EMBED_BATCH_SIZE at a time. Returns one vector per text, in the same order. */
export async function embedPassages(texts: string[]): Promise<number[][]> {
  // TODO 1: get the model with getExtractor() and make an empty array for all the vectors.
  // TODO 2: loop i = 0, 16, 32, … while i < texts.length, and take the batch
  //         texts.slice(i, i + EMBED_BATCH_SIZE).
  // TODO 3: run the model on the batch with { pooling: "cls", normalize: true }
  //         (the same call as v0/src/embed.ts, embedDocuments).
  // TODO 4: turn the output into plain arrays with .tolist() and add every vector
  //         of the batch to your array (careful: push(...batchVectors), not the batch itself).
  // TODO 5: return the array. Chunks get NO prefix; only questions do.
  throw new Error("TODO: embedPassages (src/rag/embed.ts, task 1)");
}

/** Embeds one question for searching. */
export async function embedQuery(question: string): Promise<number[]> {
  // TODO 6: put QUERY_PREFIX in front of the question, embed it, return the single vector.
  //         (Same as v0's embedQuery. You can reuse embedPassages for the model call.)
  throw new Error("TODO: embedQuery (src/rag/embed.ts, task 1)");
}
