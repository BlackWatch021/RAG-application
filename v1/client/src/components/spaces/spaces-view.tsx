"use client";
// /spaces: the user's spaces as quiet cards, and a button to make a new one.
import { FolderOpen, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AppHeader } from "@/components/layout/app-header";
import { SpaceFormDialog } from "@/components/spaces/space-form-dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useCreateSpace, useSpaces } from "@/hooks/use-spaces";
import { errorMessage } from "@/lib/api";
import { SPACE_TYPE_INFO } from "@/lib/space-types";

export function SpacesView() {
  const router = useRouter();
  const spaces = useSpaces();
  const create = useCreateSpace();
  const [dialogOpen, setDialogOpen] = useState(false);

  return (
    <>
      <AppHeader />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10 sm:px-6 sm:py-14">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-medium tracking-tight">Your spaces</h1>
            <p className="text-muted-foreground mt-1 text-sm">Each space keeps its own documents and conversation.</p>
          </div>
          {Boolean(spaces.data?.length) && (
            <Button onClick={() => setDialogOpen(true)}>
              <Plus /> New space
            </Button>
          )}
        </div>

        <div className="mt-8">
          {spaces.isPending ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {[0, 1].map((i) => (
                <Skeleton key={i} className="h-28 rounded-xl" />
              ))}
            </div>
          ) : spaces.isError ? (
            <p className="text-destructive text-sm">{errorMessage(spaces.error)}</p>
          ) : spaces.data.length === 0 ? (
            <EmptyState onCreate={() => setDialogOpen(true)} />
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2">
              {spaces.data.map((space) => (
                <li key={space.id}>
                  <Link
                    href={`/spaces/${space.id}`}
                    className="bg-card hover:border-primary/40 focus-visible:ring-ring/50 block rounded-xl border p-5 transition-colors outline-none focus-visible:ring-3"
                  >
                    <div className="truncate font-medium">{space.name}</div>
                    <div className="text-muted-foreground mt-1 text-xs">{SPACE_TYPE_INFO[space.type].label}</div>
                    <div className="text-muted-foreground/80 mt-6 text-xs">
                      Created {new Date(space.createdAt).toLocaleDateString(undefined, { dateStyle: "medium" })}
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </main>

      <SpaceFormDialog
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) create.reset();
        }}
        pending={create.isPending}
        error={create.error}
        onSubmit={(fields) =>
          create.mutate(fields, {
            onSuccess: (space) => {
              setDialogOpen(false);
              router.push(`/spaces/${space.id}`);
            },
          })
        }
      />
    </>
  );
}

function EmptyState({ onCreate }: { onCreate: () => void }) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed px-6 py-16 text-center">
      <FolderOpen className="text-muted-foreground size-8 stroke-1" />
      <h2 className="mt-4 font-medium">No spaces yet</h2>
      <p className="text-muted-foreground mt-1 max-w-xs text-sm">
        Create a space for a set of documents, like your insurance policies.
      </p>
      <Button className="mt-6" onClick={onCreate}>
        <Plus /> New space
      </Button>
    </div>
  );
}
