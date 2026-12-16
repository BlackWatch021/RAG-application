"use client";
// The left panel of a space: add documents (PDF or pasted text) and see their live status.
import { ClipboardPaste, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { DocumentRow } from "@/components/documents/document-row";
import { PasteTextDialog } from "@/components/documents/paste-text-dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useDocuments, useUploadPdf } from "@/hooks/use-documents";
import { errorMessage } from "@/lib/api";
import { LIMITS } from "@/lib/types";

export function DocumentsPanel({ spaceId }: { spaceId: string }) {
  const documents = useDocuments(spaceId);
  const upload = useUploadPdf(spaceId);
  const fileInput = useRef<HTMLInputElement>(null);
  const [pasteOpen, setPasteOpen] = useState(false);

  function onFileChosen(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = ""; // so choosing the same file again still triggers a change
    if (!file) return;

    // Check early in the browser (the server checks again)
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      toast.error("Only PDF files are supported. For other text, use Paste text.");
      return;
    }
    if (file.size > LIMITS.maxFileBytes) {
      toast.error(`That file is ${(file.size / 1024 / 1024).toFixed(1)} MB; the limit is 10 MB.`);
      return;
    }
    upload.mutate(file, {
      onSuccess: () => toast.success(`Reading “${file.name}”…`),
      onError: (err) => toast.error(errorMessage(err)),
    });
  }

  return (
    <section aria-label="Documents" className="flex h-full flex-col">
      <div className="flex items-center justify-between px-2">
        <h2 className="text-muted-foreground text-xs font-medium tracking-wider uppercase">Documents</h2>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button variant="outline" onClick={() => fileInput.current?.click()} disabled={upload.isPending}>
          <Upload /> {upload.isPending ? "Uploading…" : "Upload PDF"}
        </Button>
        <Button variant="outline" onClick={() => setPasteOpen(true)}>
          <ClipboardPaste /> Paste text
        </Button>
        <input
          ref={fileInput}
          type="file"
          accept="application/pdf,.pdf"
          className="hidden"
          onChange={onFileChosen}
        />
      </div>

      <div className="mt-4 min-h-0 flex-1 overflow-y-auto">
        {documents.isPending ? (
          <div className="grid gap-2 px-2">
            <Skeleton className="h-10" />
            <Skeleton className="h-10" />
          </div>
        ) : documents.isError ? (
          <p className="text-destructive px-2 text-sm">{errorMessage(documents.error)}</p>
        ) : documents.data.length === 0 ? (
          <p className="text-muted-foreground px-2 py-6 text-sm leading-relaxed">
            No documents yet. Upload a PDF, such as an insurance policy, and it will be ready to ask about in a
            moment.
          </p>
        ) : (
          <ul className="flex flex-col gap-0.5">
            {documents.data.map((document) => (
              <DocumentRow key={document.id} document={document} />
            ))}
          </ul>
        )}
      </div>

      <p className="text-muted-foreground/80 mt-3 px-2 text-xs leading-relaxed">
        PDFs up to 10 MB and 100 pages, with selectable text. Up to {LIMITS.maxDocumentsPerUser} documents in total.
      </p>

      <PasteTextDialog spaceId={spaceId} open={pasteOpen} onOpenChange={setPasteOpen} />
    </section>
  );
}
