"use client";
// The question box. Enter sends, Shift+Enter adds a new line. While an answer is being
// written, the send button becomes a Stop button.
import { ArrowUp, Square } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { LIMITS } from "@/lib/types";

type Props = {
  onSend: (question: string) => void;
  onStop: () => void;
  busy: boolean;
  disabled: boolean;
  placeholder: string;
};

export function Composer({ onSend, onStop, busy, disabled, placeholder }: Props) {
  const [text, setText] = useState("");
  const tooLong = text.length > LIMITS.maxQuestionChars;
  const canSend = text.trim().length > 0 && !tooLong && !busy && !disabled;

  function send() {
    if (!canSend) return;
    onSend(text.trim());
    setText("");
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        send();
      }}
      className="bg-card focus-within:border-ring/60 relative rounded-2xl border p-2 transition-colors"
    >
      <Textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            send();
          }
        }}
        placeholder={placeholder}
        disabled={disabled}
        aria-label="Your question"
        rows={1}
        className="max-h-40 min-h-10 resize-none border-0 bg-transparent pr-12 text-[15px] shadow-none focus-visible:ring-0 dark:bg-transparent"
      />
      <div className="absolute right-2 bottom-2">
        {busy ? (
          <Button type="button" size="icon" variant="secondary" onClick={onStop} aria-label="Stop the answer">
            <Square className="size-3 fill-current" />
          </Button>
        ) : (
          <Button type="submit" size="icon" disabled={!canSend} aria-label="Send">
            <ArrowUp />
          </Button>
        )}
      </div>
      {text.length > LIMITS.maxQuestionChars * 0.8 && (
        <p className={`px-3 pt-1 text-xs ${tooLong ? "text-destructive" : "text-muted-foreground"}`}>
          {text.length} / {LIMITS.maxQuestionChars}
        </p>
      )}
    </form>
  );
}
