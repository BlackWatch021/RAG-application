"use client";
// An answer: markdown text (it can have **bold** and lists), with [1] markers shown as
// small citation chips, and the sources (file + page) listed underneath.
import { FileText } from "lucide-react";
import ReactMarkdown, { type Components } from "react-markdown";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { Source } from "@/lib/types";

/** "health.pdf · p. 2", or just the title for pasted text (no pages) */
export function sourceLabel(source: Source): string {
  return source.page === null ? source.fileName : `${source.fileName} · p. ${source.page}`;
}

/**
 * Turns "[1]" and "[1, 3]" into markdown links "[1](#cite-1)", so the markdown renderer
 * hands them to our `a` component below, which draws them as chips.
 * (?!\() skips real markdown links like [text](url).
 */
function linkCitations(text: string): string {
  return text.replace(/\[(\d+(?:\s*,\s*\d+)*)\](?!\()/g, (_, numbers: string) =>
    numbers
      .split(",")
      .map((n) => `[${n.trim()}](#cite-${n.trim()})`)
      .join(""),
  );
}

export function AnswerText({ text, sources, streaming }: { text: string; sources: Source[]; streaming?: boolean }) {
  const components: Components = {
    a: ({ href, children }) => {
      if (href?.startsWith("#cite-")) {
        const n = Number(href.slice(6));
        const source = sources.find((s) => s.refs?.includes(n));
        const chip = (
          <span className="bg-accent text-accent-foreground mx-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded px-1 align-[0.15em] text-[10px] font-medium tabular-nums">
            {children}
          </span>
        );
        if (!source) return chip;
        return (
          <Tooltip>
            <TooltipTrigger asChild>{chip}</TooltipTrigger>
            <TooltipContent>{sourceLabel(source)}</TooltipContent>
          </Tooltip>
        );
      }
      return (
        <a href={href} target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-2">
          {children}
        </a>
      );
    },
    p: ({ children }) => <p className="my-2 first:mt-0 last:mb-0">{children}</p>,
    ul: ({ children }) => <ul className="my-2 list-disc space-y-1 pl-5">{children}</ul>,
    ol: ({ children }) => <ol className="my-2 list-decimal space-y-1 pl-5">{children}</ol>,
    strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
  };

  return (
    <div>
      <div className="text-[15px] leading-relaxed">
        <ReactMarkdown components={components}>{linkCitations(text)}</ReactMarkdown>
        {streaming && <span className="bg-primary/60 ml-0.5 inline-block h-4 w-1.5 animate-pulse align-middle" />}
      </div>

      {sources.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Sources">
          {sources.map((source) => (
            <li
              key={`${source.fileName}#${source.page}`}
              className="text-muted-foreground inline-flex max-w-full items-center gap-1.5 rounded-md border px-2 py-1 text-xs"
            >
              <FileText className="size-3 shrink-0" />
              <span className="truncate">{sourceLabel(source)}</span>
              {source.refs?.length ? (
                <span className="text-muted-foreground/70 tabular-nums">[{source.refs.join(", ")}]</span>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
