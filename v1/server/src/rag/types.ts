// Shapes shared by the RAG functions (src/rag/*) and the routes that call them.

/** The text of one page. `page` is null for pasted text (it has no pages). */
export type PageText = { page: number | null; text: string };

/** A chunk before it's embedded and saved. */
export type ChunkDraft = {
  chunkIndex: number; // 0, 1, 2… across the whole document
  page: number | null; // the page this chunk comes from
  text: string;
};

/** A chunk found by the vector search, with what citations need. */
export type RetrievedChunk = {
  id: number;
  documentId: string;
  fileName: string;
  page: number | null;
  text: string;
  score: number; // cosine similarity: higher = closer in meaning
};

/** One past question and its answer (chat history). */
export type HistoryTurn = { question: string; answer: string };

/** A citation shown under an answer and saved with the message. */
export type Source = {
  fileName: string;
  page: number | null;
  refs?: number[]; // the [n] markers in the answer that point here, e.g. [1, 3]
};

/** Everything the answer prompt needs. */
export type AnswerInput = {
  instructions: string; // the space's instructions (preset + optional free text)
  history: HistoryTurn[]; // the last HISTORY_TURNS turns, oldest first
  chunks: RetrievedChunk[]; // the top-k chunks for this question
  question: string; // the user's question as they typed it
};

/** A failure the user should see, e.g. "This looks like a scanned PDF". */
export class IngestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "IngestError";
  }
}
