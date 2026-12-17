// DEV MODE ONLY: a small line under an answer saying which models did the work:
// who rewrote the question for the search, and who wrote the answer (on which API key).
// In a production build (npm run build), NODE_ENV is "production" and this renders nothing.
import type { AnswerMeta } from "@/lib/types";

const MODEL_NAMES: Record<string, string> = {
  "gemma-4-31b-it": "Gemma 1 (31B)",
  "gemma-4-26b-a4b-it": "Gemma 2 (26B)",
  "gemini-3.5-flash-lite": "Flash Lite",
};
const nameOf = (model: string) => MODEL_NAMES[model] ?? model;

function rewriteLabel(by: string): string {
  if (by === "not-needed") return "not needed (first question)";
  if (by === "previous-question") return "both Gemmas busy → previous question added";
  return nameOf(by);
}

export function ModelInfo({ meta, question }: { meta?: AnswerMeta; question: string }) {
  if (process.env.NODE_ENV !== "development" || !meta) return null;

  const answer = meta.model
    ? `${nameOf(meta.model)}${meta.key === "backup" ? " · backup key" : ""}`
    : "none (no documents to search)";
  const searchedFor = meta.searchQuestion !== question ? meta.searchQuestion : null;

  return (
    <div className="text-muted-foreground/80 mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px]">
      <span className="rounded border border-dashed px-1 py-px">dev</span>
      <span>rewrite: {rewriteLabel(meta.rewrittenBy)}</span>
      <span>answer: {answer}</span>
      {searchedFor && <span className="basis-full">searched: “{searchedFor}”</span>}
    </div>
  );
}
