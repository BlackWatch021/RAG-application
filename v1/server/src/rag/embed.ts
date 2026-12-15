// Embeddings with the local model (bge-small, 384 numbers per text), in batches.
// v0 embedded everything in ONE model call. A 100-page policy has ~460 chunks;
// doing them all at once needs a lot of RAM (bad on a 1 GB server), and one call
// per chunk is slow. So we embed EMBED_BATCH_SIZE (16) chunks per call.
import { pipeline, type FeatureExtractionPipeline } from "@huggingface/transformers";
import { EMBED_BATCH_SIZE, EMBEDDING_MODEL, QUERY_PREFIX } from "../config.ts";

let extractorPromise: Promise<FeatureExtractionPipeline> | null = null;

/**
 * Loads the model once and keeps it in memory. Storing the promise (not the result)
 * means two requests arriving at the same time share one load instead of loading twice.
 */
function getExtractor(): Promise<FeatureExtractionPipeline> {
  extractorPromise ??= pipeline("feature-extraction", EMBEDDING_MODEL);
  return extractorPromise;
}

/** Loads the model ahead of time, so the first upload or question isn't slow. */
export async function warmUpEmbeddings(): Promise<void> {
  await getExtractor();
}

/** Embeds chunk texts, EMBED_BATCH_SIZE at a time. Returns one vector per text, in the same order. */
export async function embedPassages(texts: string[]): Promise<number[][]> {
  const model = await getExtractor();
  const vectors: number[][] = [];

  for (let i = 0; i < texts.length; i += EMBED_BATCH_SIZE) {
    const batch = texts.slice(i, i + EMBED_BATCH_SIZE);
    // CLS pooling + normalised, as bge expects: then a dot product = cosine similarity
    const output = await model(batch, { pooling: "cls", normalize: true });
    vectors.push(...(output.tolist() as number[][]));
  }

  return vectors;
}

/** Embeds one question for searching. Only questions get the prefix, chunks don't. */
export async function embedQuery(question: string): Promise<number[]> {
  const [vector] = await embedPassages([`${QUERY_PREFIX}${question}`]);
  return vector;
}
