"use client";
// Add a document by pasting its text (e.g. copied from a web page or an email).
import { useState } from "react";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useAddText } from "@/hooks/use-documents";
import { errorMessage } from "@/lib/api";
import { LIMITS } from "@/lib/types";

type Props = { spaceId: string; open: boolean; onOpenChange: (open: boolean) => void };

export function PasteTextDialog({ spaceId, open, onOpenChange }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        {open && <PasteTextForm spaceId={spaceId} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function PasteTextForm({ spaceId, onDone }: { spaceId: string; onDone: () => void }) {
  const addText = useAddText(spaceId);
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const tooLong = text.length > LIMITS.maxTextChars;
  const canSubmit = title.trim() && text.trim() && !tooLong && !addText.isPending;

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!canSubmit) return;
    addText.mutate({ title: title.trim(), text }, { onSuccess: onDone });
  }

  return (
    <form onSubmit={submit} className="grid gap-5">
      <DialogHeader>
        <DialogTitle>Paste text</DialogTitle>
        <DialogDescription>For text that isn&apos;t a PDF. Answers will cite it by its title.</DialogDescription>
      </DialogHeader>

      <FormField
        label="Title"
        name="title"
        placeholder="Car policy notes"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        maxLength={200}
        autoFocus
      />

      <div className="grid gap-1.5">
        <Textarea
          aria-label="Text"
          placeholder="Paste the text here…"
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="field-sizing-fixed h-56 resize-none"
        />
        <p className={tooLong ? "text-destructive text-xs" : "text-muted-foreground text-xs"}>
          {text.length.toLocaleString()} / {LIMITS.maxTextChars.toLocaleString()} characters
        </p>
      </div>

      {addText.isError && <p className="text-destructive text-sm">{errorMessage(addText.error)}</p>}

      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={!canSubmit}>
          {addText.isPending ? "Adding…" : "Add text"}
        </Button>
      </DialogFooter>
    </form>
  );
}
