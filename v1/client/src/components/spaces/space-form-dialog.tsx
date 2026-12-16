"use client";
// The dialog for creating a space, and for editing one (same fields).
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
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { SpaceFields } from "@/hooks/use-spaces";
import { errorMessage } from "@/lib/api";
import { SPACE_TYPE_INFO } from "@/lib/space-types";
import { SPACE_TYPES, type Space, type SpaceType } from "@/lib/types";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  space?: Space; // given = edit mode
  onSubmit: (fields: SpaceFields) => void;
  pending: boolean;
  error: unknown;
};

export function SpaceFormDialog({ open, onOpenChange, space, ...rest }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        {/* key: a fresh form (fresh state) each time the dialog opens */}
        {open && <SpaceForm key={space?.id ?? "new"} space={space} onCancel={() => onOpenChange(false)} {...rest} />}
      </DialogContent>
    </Dialog>
  );
}

function SpaceForm({
  space,
  onSubmit,
  pending,
  error,
  onCancel,
}: Omit<Props, "open" | "onOpenChange"> & { onCancel: () => void }) {
  const [name, setName] = useState(space?.name ?? "");
  const [type, setType] = useState<SpaceType>(space?.type ?? "insurance");
  const [instructions, setInstructions] = useState(space?.instructions ?? "");

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim()) return;
    onSubmit({ name: name.trim(), type, instructions: instructions.trim() });
  }

  return (
    <form onSubmit={submit} className="grid gap-5">
      <DialogHeader>
        <DialogTitle>{space ? "Edit space" : "New space"}</DialogTitle>
        <DialogDescription>
          A space holds related documents, like your health and car policies. Answers only use this space&apos;s
          documents.
        </DialogDescription>
      </DialogHeader>

      <FormField
        label="Name"
        name="name"
        placeholder="My insurance"
        value={name}
        onChange={(e) => setName(e.target.value)}
        maxLength={100}
        autoFocus
        required
      />

      <div className="grid gap-1.5">
        <Label className="text-muted-foreground font-normal">Type</Label>
        <Select value={type} onValueChange={(value) => setType(value as SpaceType)}>
          <SelectTrigger className="h-10 w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {SPACE_TYPES.map((t) => (
              <SelectItem key={t} value={t}>
                {SPACE_TYPE_INFO[t].label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-muted-foreground text-xs">{SPACE_TYPE_INFO[type].description}</p>
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="instructions" className="text-muted-foreground font-normal">
          Extra instructions <span className="text-muted-foreground/70">(optional)</span>
        </Label>
        <Textarea
          id="instructions"
          placeholder="e.g. Explain terms simply. I live in Ontario."
          value={instructions}
          onChange={(e) => setInstructions(e.target.value)}
          maxLength={2000}
          rows={3}
        />
      </div>

      {Boolean(error) && <p className="text-destructive text-sm">{errorMessage(error)}</p>}

      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending || !name.trim()}>
          {pending ? "Saving…" : space ? "Save" : "Create space"}
        </Button>
      </DialogFooter>
    </form>
  );
}
