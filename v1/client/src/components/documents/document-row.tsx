"use client";
// One document in the list: icon, name, pages, status, and a ⋯ menu (open, delete).
import { Download, FileText, MoreHorizontal, ScrollText, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { StatusBadge } from "@/components/documents/status-badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { openDocumentFile, useDeleteDocument } from "@/hooks/use-documents";
import { errorMessage } from "@/lib/api";
import type { SpaceDocument } from "@/lib/types";

export function DocumentRow({ document }: { document: SpaceDocument }) {
  const remove = useDeleteDocument(document.spaceId);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const Icon = document.sourceType === "pdf" ? FileText : ScrollText;

  const details =
    document.sourceType === "text"
      ? "Pasted text"
      : document.pageCount
        ? `${document.pageCount} ${document.pageCount === 1 ? "page" : "pages"}`
        : "PDF";

  return (
    // min-w-0: lets the name shrink and truncate instead of pushing the badge out of view
    <li className="group hover:bg-muted/60 flex min-w-0 items-center gap-3 rounded-lg px-2 py-2 transition-colors">
      <Icon className="text-muted-foreground size-4 shrink-0 stroke-[1.5]" />
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm" title={document.fileName}>
          {document.fileName}
        </div>
        <div className="text-muted-foreground text-xs">{details}</div>
      </div>
      <StatusBadge status={document.status} error={document.errorMessage} />

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon-sm"
            className="text-muted-foreground opacity-60 group-hover:opacity-100 focus-visible:opacity-100"
            aria-label={`Options for ${document.fileName}`}
          >
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem
            onSelect={() => openDocumentFile(document.id).catch((err) => toast.error(errorMessage(err)))}
          >
            <Download className="size-4" /> Open original
          </DropdownMenuItem>
          <DropdownMenuItem variant="destructive" onSelect={() => setConfirmOpen(true)}>
            <Trash2 className="size-4" /> Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Delete this document?"
        description={`“${document.fileName}” will be removed and won't be used for answers any more. Past answers keep their citations.`}
        onConfirm={() =>
          remove.mutate(document.id, {
            onSuccess: () => toast.success("Document deleted"),
            onError: (err) => toast.error(errorMessage(err)),
          })
        }
      />
    </li>
  );
}
