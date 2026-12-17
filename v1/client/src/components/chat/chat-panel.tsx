"use client";
// The right side of a space: the conversation and the question box.
import { CircleAlert, Sparkles } from "lucide-react";
import { useEffect, useRef } from "react";
import { AnswerText } from "@/components/chat/answer-text";
import { Composer } from "@/components/chat/composer";
import { ModelInfo } from "@/components/chat/model-info";
import { Skeleton } from "@/components/ui/skeleton";
import { hasReadyDocument, useDocuments } from "@/hooks/use-documents";
import { useChat, type PendingTurn } from "@/hooks/use-chat";
import { useMe } from "@/hooks/use-me";
import { errorMessage } from "@/lib/api";
import { SPACE_TYPE_INFO } from "@/lib/space-types";
import { LIMITS, type Space } from "@/lib/types";

export function ChatPanel({ space }: { space: Space }) {
  const { messages, pending, busy, ask, stop } = useChat(space.id);
  const documents = useDocuments(space.id);
  const { data: me } = useMe();
  const canAsk = hasReadyDocument(documents.data);
  const left = me?.messagesLeftToday;
  const outOfQuestions = left === 0;

  // Keep the newest text in view while it streams, unless the user scrolled up to read
  const scroller = useRef<HTMLDivElement>(null);
  const stickToBottom = useRef(true);
  useEffect(() => {
    const el = scroller.current;
    if (el && stickToBottom.current) el.scrollTop = el.scrollHeight;
  }, [messages.data, pending]);

  const history = messages.data ?? [];
  const empty = history.length === 0 && !pending;

  return (
    <section aria-label="Chat" className="flex h-full min-h-0 flex-col">
      <div
        ref={scroller}
        onScroll={(e) => {
          const el = e.currentTarget;
          stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        }}
        className="min-h-0 flex-1 overflow-y-auto"
      >
        <div className="mx-auto w-full max-w-2xl px-4 py-8 sm:px-6">
          {messages.isPending ? (
            <div className="grid gap-4">
              <Skeleton className="ml-auto h-9 w-1/2" />
              <Skeleton className="h-20 w-full" />
            </div>
          ) : messages.isError ? (
            <p className="text-destructive text-sm">{errorMessage(messages.error)}</p>
          ) : empty ? (
            <EmptyChat space={space} canAsk={canAsk} onPick={(q) => ask(q)} disabled={outOfQuestions} />
          ) : (
            <ol className="grid gap-10">
              {history.map((m) => (
                <Turn key={m.id} question={m.question}>
                  <AnswerText text={m.answer} sources={m.sources} />
                  <ModelInfo meta={m.meta} question={m.question} />
                </Turn>
              ))}
              {pending && <PendingAnswer turn={pending} />}
            </ol>
          )}
        </div>
      </div>

      <div className="mx-auto w-full max-w-2xl px-4 pb-4 sm:px-6">
        <Composer
          onSend={(q) => {
            stickToBottom.current = true;
            ask(q);
          }}
          onStop={stop}
          busy={busy}
          disabled={!canAsk || outOfQuestions}
          placeholder={
            outOfQuestions
              ? "You've used today's questions. Come back tomorrow."
              : canAsk
                ? "Ask about your documents…"
                : "Add a document to start asking…"
          }
        />
        <p className="text-muted-foreground/80 mt-2 text-center text-xs">
          Answers come only from this space&apos;s documents.
          {left !== undefined && ` · ${left} of ${LIMITS.dailyMessages} questions left today`}
        </p>
      </div>
    </section>
  );
}

function Turn({ question, children }: { question: string; children: React.ReactNode }) {
  return (
    <li className="grid gap-4">
      <div className="bg-secondary ml-auto max-w-[85%] rounded-2xl rounded-br-md px-4 py-2.5 text-[14px] whitespace-pre-wrap">
        {question}
      </div>
      {/* The reply's bubble: left side, white card with a thin border (the question is the grey bubble on the right) */}
      <div className="bg-card mr-auto w-fit max-w-[90%] min-w-0 rounded-2xl rounded-bl-md border px-4 py-3 shadow-xs">
        {children}
      </div>
    </li>
  );
}

function PendingAnswer({ turn }: { turn: PendingTurn }) {
  return (
    <Turn question={turn.question}>
      {turn.state === "searching" ? (
        <p className="text-muted-foreground animate-pulse text-sm">Searching your documents…</p>
      ) : (
        <AnswerText text={turn.answer} sources={turn.sources} streaming={turn.state === "streaming"} />
      )}
      <ModelInfo meta={turn.meta} question={turn.question} />
      {turn.state === "stopped" && <p className="text-muted-foreground mt-2 text-xs">Stopped. This answer wasn&apos;t saved.</p>}
      {turn.state === "error" && (
        <p className="text-destructive mt-2 flex items-start gap-1.5 text-sm">
          <CircleAlert className="mt-0.5 size-4 shrink-0" /> {turn.error}
        </p>
      )}
    </Turn>
  );
}

function EmptyChat({
  space,
  canAsk,
  disabled,
  onPick,
}: {
  space: Space;
  canAsk: boolean;
  disabled: boolean;
  onPick: (question: string) => void;
}) {
  return (
    <div className="flex flex-col items-center pt-10 text-center sm:pt-20">
      <Sparkles className="text-primary/70 size-6 stroke-[1.5]" />
      <h2 className="mt-4 text-lg font-medium">Ask anything about your documents</h2>
      <p className="text-muted-foreground mt-1 max-w-sm text-sm">
        {canAsk
          ? "Every answer cites the file and page it came from."
          : "Add a PDF or paste some text on the left. Once it's ready, you can ask questions here."}
      </p>
      {canAsk && (
        <div className="mt-8 flex max-w-lg flex-wrap justify-center gap-2">
          {SPACE_TYPE_INFO[space.type].suggestions.map((q) => (
            <button
              key={q}
              type="button"
              disabled={disabled}
              onClick={() => onPick(q)}
              className="hover:bg-accent hover:text-accent-foreground text-muted-foreground rounded-full border px-3.5 py-1.5 text-sm transition-colors disabled:opacity-50"
            >
              {q}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
