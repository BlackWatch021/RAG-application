"use client";
// Asking questions. The history comes from GET /messages; a new answer streams in over
// SSE (a POST, read with readSse) and is added to the history when it's done.
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { meKey } from "@/hooks/use-me";
import { api, errorMessage, toApiError } from "@/lib/api";
import { readSse } from "@/lib/sse";
import type { AnswerMeta, Message, Source } from "@/lib/types";

export const messagesKey = (spaceId: string) => ["spaces", spaceId, "messages"] as const;

/** The answer being written right now (not saved yet). */
export type PendingTurn = {
  question: string;
  answer: string;
  sources: Source[];
  // searching: waiting for the first words · streaming: words arriving
  // stopped: the user pressed Stop · error: something failed
  state: "searching" | "streaming" | "stopped" | "error";
  error?: string;
  meta?: AnswerMeta; // which models are at work (shown in dev mode)
};

export function useChat(spaceId: string) {
  const queryClient = useQueryClient();
  const messages = useQuery({
    queryKey: messagesKey(spaceId),
    queryFn: () => api<{ messages: Message[] }>(`/spaces/${spaceId}/messages`).then((r) => r.messages),
  });

  const [pending, setPending] = useState<PendingTurn | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const busy = pending?.state === "searching" || pending?.state === "streaming";

  // Leaving the page stops the answer (the server then stops too and saves nothing)
  useEffect(() => () => abortRef.current?.abort(), []);

  const ask = useCallback(
    async (question: string) => {
      const abort = new AbortController();
      abortRef.current = abort;
      let turn: PendingTurn = { question, answer: "", sources: [], state: "searching" };
      const update = (changes: Partial<PendingTurn>) => {
        turn = { ...turn, ...changes };
        setPending(turn);
      };
      update({});

      try {
        const response = await fetch(`/api/spaces/${spaceId}/chat`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ question }),
          signal: abort.signal,
        });
        // Errors before streaming starts (429 daily limit, 400, 404) come back as JSON
        if (!response.ok) throw await toApiError(response);

        for await (const { event, data } of readSse(response)) {
          if (event === "meta") update({ meta: data as AnswerMeta });
          else if (event === "token") update({ answer: turn.answer + String(data), state: "streaming" });
          else if (event === "sources") update({ sources: data as Source[] });
          else if (event === "error") throw new Error((data as { error: string }).error);
          else if (event === "done") {
            const saved: Message = {
              id: (data as { messageId: number }).messageId,
              question,
              answer: turn.answer,
              sources: turn.sources,
              createdAt: new Date().toISOString(),
              meta: turn.meta,
            };
            queryClient.setQueryData<Message[]>(messagesKey(spaceId), (list) => [...(list ?? []), saved]);
            setPending(null);
            void queryClient.invalidateQueries({ queryKey: meKey }); // questions left today
            return;
          }
        }
        // The stream ended without "done": the connection broke
        throw new Error("The connection was interrupted. Please ask again.");
      } catch (err) {
        if (abort.signal.aborted) update({ state: "stopped" });
        else update({ state: "error", error: errorMessage(err) });
      } finally {
        if (abortRef.current === abort) abortRef.current = null;
      }
    },
    [spaceId, queryClient],
  );

  const stop = useCallback(() => abortRef.current?.abort(), []);

  return { messages, pending, busy, ask, stop };
}
