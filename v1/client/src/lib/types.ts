// The shapes the Express API sends back (same as v1/server). Dates arrive as ISO strings.

export type User = {
  id: string;
  email: string;
  username: string | null;
  firstName: string | null;
  lastName: string | null;
  createdAt: string;
  messagesLeftToday?: number; // questions the user can still ask today (from GET /me)
};

export const SPACE_TYPES = ["insurance", "manual", "general"] as const;
export type SpaceType = (typeof SPACE_TYPES)[number];

export type Space = {
  id: string;
  userId: string;
  name: string;
  type: SpaceType;
  instructions: string | null;
  createdAt: string;
};

export type DocumentStatus = "pending" | "processing" | "ready" | "failed";

// "Document" is a built-in browser type, so ours is called SpaceDocument
export type SpaceDocument = {
  id: string;
  spaceId: string;
  fileName: string;
  sourceType: "pdf" | "text";
  pageCount: number | null;
  status: DocumentStatus;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
};

/** A citation under an answer. page is null for pasted text. */
export type Source = {
  fileName: string;
  page: number | null;
  refs?: number[]; // which [n] markers in the answer point here (missing on older messages)
};

/** Which models produced an answer (the chat stream's "meta" event). Shown in dev mode only. */
export type AnswerMeta = {
  searchQuestion: string; // what the search actually looked for
  model: string | null; // the model that answered (null: no documents, no LLM call)
  key: "main" | "backup" | null; // which Gemini API key
  rewrittenBy: string; // a model id, "not-needed" or "previous-question"
};

export type Message = {
  id: number;
  question: string;
  answer: string;
  sources: Source[];
  createdAt: string;
  meta?: AnswerMeta; // only for answers given in this browser session (not saved on the server)
};

/** One live status change from GET /spaces/:id/documents/events */
export type StatusEvent = {
  documentId: string;
  spaceId: string;
  status: DocumentStatus;
  error?: string | null;
};

/** Limits enforced by the server (v1/server/src/config.ts), checked early in the browser too */
export const LIMITS = {
  maxFileBytes: 10 * 1024 * 1024,
  maxTextChars: 300_000,
  maxDocumentsPerUser: 5,
  maxQuestionChars: 2_000,
  dailyMessages: 15,
} as const;
