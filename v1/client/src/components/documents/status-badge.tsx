// A small, quiet status label: processing (amber, spinning), ready (green), failed (red).
import { Check, CircleAlert, LoaderCircle } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import type { DocumentStatus } from "@/lib/types";

const STYLES: Record<DocumentStatus, { label: string; className: string }> = {
  pending: { label: "Queued", className: "bg-warning-soft text-warning" },
  processing: { label: "Reading", className: "bg-warning-soft text-warning" },
  ready: { label: "Ready", className: "bg-success-soft text-success" },
  failed: { label: "Failed", className: "bg-danger-soft text-destructive" },
};

export function StatusBadge({ status, error }: { status: DocumentStatus; error?: string | null }) {
  const { label, className } = STYLES[status];
  const badge = (
    <span
      className={cn("inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium", className)}
    >
      {status === "ready" ? (
        <Check className="size-3" />
      ) : status === "failed" ? (
        <CircleAlert className="size-3" />
      ) : (
        <LoaderCircle className="size-3 animate-spin" />
      )}
      {label}
    </span>
  );

  if (status !== "failed" || !error) return badge;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button type="button" className="rounded-full" aria-label={`Failed: ${error}`}>
          {badge}
        </button>
      </TooltipTrigger>
      <TooltipContent className="max-w-64">{error}</TooltipContent>
    </Tooltip>
  );
}
