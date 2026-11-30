import {
  pipeline,
  type FeatureExtractionPipeline,
} from "@huggingface/transformers";
import { EMBEDDING_MODEL, QUERY_PREFIX } from "./config.ts";

let extractor: FeatureExtractionPipeline | null = null;

const getExtractor = async (): Promise<FeatureExtractionPipeline> => {
  if (extractor === null) {
    extractor = await pipeline("feature-extraction", EMBEDDING_MODEL);
  }
  return extractor;
};

export const embedDocuments = async (texts: string[]): Promise<number[][]> => {
  const model = await getExtractor();
  const output = await model(texts, { pooling: "cls", normalize: true });
  return output.tolist() as number[][];
};

export const embedQuery = async (question: string): Promise<number[]> => {
  const toask = `${QUERY_PREFIX}${question}`;
  const output = await embedDocuments([toask]);
  return output[0];
};
