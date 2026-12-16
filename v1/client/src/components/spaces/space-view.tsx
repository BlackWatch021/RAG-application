"use client";
// /spaces/[spaceId]: documents on the left, chat on the right.
// On a phone the documents move into a drawer that slides in from the left.
import { ChevronLeft, Files, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ChatPanel } from "@/components/chat/chat-panel";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { DocumentsPanel } from "@/components/documents/documents-panel";
import { AppHeader } from "@/components/layout/app-header";
import { SpaceFormDialog } from "@/components/spaces/space-form-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { useDocumentEvents } from "@/hooks/use-documents";
import { useDeleteSpace, useSpace, useUpdateSpace } from "@/hooks/use-spaces";
import { ApiError, errorMessage } from "@/lib/api";
import { APP_NAME } from "@/lib/site";
import { SPACE_TYPE_INFO } from "@/lib/space-types";
import type { Space } from "@/lib/types";

export function SpaceView({ spaceId }: { spaceId: string }) {
  const space = useSpace(spaceId);
  useDocumentEvents(spaceId); // live document status, once for the whole page

  // The browser tab shows the space's name once it's loaded
  const name = space.data?.name;
  useEffect(() => {
    if (name) document.title = `${name} · ${APP_NAME}`;
  }, [name]);

  if (space.isError) {
    const missing = space.error instanceof ApiError && space.error.status === 404;
    return (
      <>
        <AppHeader />
        <main className="flex flex-1 flex-col items-center justify-center px-6 text-center">
          <h1 className="text-lg font-medium">{missing ? "This space doesn't exist" : "Couldn't open this space"}</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            {missing ? "It may have been deleted." : errorMessage(space.error)}
          </p>
          <Button asChild variant="outline" className="mt-6">
            <Link href="/spaces">Back to your spaces</Link>
          </Button>
        </main>
      </>
    );
  }

  return (
    <div className="flex h-dvh flex-col">
      <AppHeader>
        <Button asChild variant="ghost" size="icon-sm" className="text-muted-foreground -ml-1">
          <Link href="/spaces" aria-label="Back to your spaces">
            <ChevronLeft />
          </Link>
        </Button>
        {space.data ? <SpaceTitle space={space.data} /> : <Skeleton className="h-5 w-40" />}
      </AppHeader>

      <div className="mx-auto grid min-h-0 w-full max-w-6xl flex-1 md:grid-cols-[300px_1fr]">
        <aside className="hidden min-h-0 border-r px-3 py-6 md:block">
          <DocumentsPanel spaceId={spaceId} />
        </aside>
        <div className="flex min-h-0 flex-col">
          <MobileDocumentsButton spaceId={spaceId} />
          {space.data ? <ChatPanel space={space.data} /> : null}
        </div>
      </div>
    </div>
  );
}

function SpaceTitle({ space }: { space: Space }) {
  const router = useRouter();
  const update = useUpdateSpace(space.id);
  const remove = useDeleteSpace();
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  return (
    <>
      <div className="flex min-w-0 items-baseline gap-2">
        <h1 className="truncate text-sm font-medium">{space.name}</h1>
        <span className="text-muted-foreground hidden text-xs sm:inline">{SPACE_TYPE_INFO[space.type].label}</span>
      </div>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon-sm" className="text-muted-foreground" aria-label="Space options">
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          <DropdownMenuItem onSelect={() => setEditOpen(true)}>
            <Pencil className="size-4" /> Edit space
          </DropdownMenuItem>
          <DropdownMenuItem variant="destructive" onSelect={() => setDeleteOpen(true)}>
            <Trash2 className="size-4" /> Delete space
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <SpaceFormDialog
        open={editOpen}
        onOpenChange={(open) => {
          setEditOpen(open);
          if (!open) update.reset();
        }}
        space={space}
        pending={update.isPending}
        error={update.error}
        onSubmit={(fields) => update.mutate(fields, { onSuccess: () => setEditOpen(false) })}
      />
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete this space?"
        description={`“${space.name}”, its documents and its conversation will be deleted for good.`}
        confirmLabel="Delete space"
        onConfirm={() =>
          remove.mutate(space.id, {
            onSuccess: () => {
              toast.success("Space deleted");
              router.replace("/spaces");
            },
            onError: (err) => toast.error(errorMessage(err)),
          })
        }
      />
    </>
  );
}

function MobileDocumentsButton({ spaceId }: { spaceId: string }) {
  return (
    <div className="border-b px-4 py-2 md:hidden">
      <Sheet>
        <SheetTrigger asChild>
          <Button variant="ghost" size="sm" className="text-muted-foreground -ml-2">
            <Files /> Documents
          </Button>
        </SheetTrigger>
        <SheetContent side="left" className="w-[88vw] max-w-sm px-3 py-6">
          <SheetHeader className="sr-only">
            <SheetTitle>Documents</SheetTitle>
            <SheetDescription>Add documents and see their status.</SheetDescription>
          </SheetHeader>
          <DocumentsPanel spaceId={spaceId} />
        </SheetContent>
      </Sheet>
    </div>
  );
}
