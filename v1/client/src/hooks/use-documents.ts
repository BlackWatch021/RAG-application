"use client";
// A space's documents: the list, live status updates, upload, paste, delete, download.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { api } from "@/lib/api";
import type { SpaceDocument, StatusEvent } from "@/lib/types";

export const documentsKey = (spaceId: string) => ["spaces", spaceId, "documents"] as const;

export function useDocuments(spaceId: string) {
  return useQuery({
    queryKey: documentsKey(spaceId),
    queryFn: () => api<{ documents: SpaceDocument[] }>(`/spaces/${spaceId}/documents`).then((r) => r.documents),
  });
}

/**
 * Keeps the document list live while the space is open (DESIGN.md Q5.3).
 * EventSource is the browser's built-in SSE client: it opens a GET, keeps it open,
 * and reconnects by itself if the connection drops. On every (re)connect the server
 * sends a "snapshot" first, so the list is always caught up.
 */
export function useDocumentEvents(spaceId: string) {
  const queryClient = useQueryClient();

  useEffect(() => {
    const key = documentsKey(spaceId);
    const source = new EventSource(`/api/spaces/${spaceId}/documents/events`);

    source.addEventListener("snapshot", (e) => {
      const { documents } = JSON.parse((e as MessageEvent).data) as { documents: SpaceDocument[] };
      queryClient.setQueryData(key, documents);
    });

    source.addEventListener("status", (e) => {
      const event = JSON.parse((e as MessageEvent).data) as StatusEvent;
      const list = queryClient.getQueryData<SpaceDocument[]>(key);
      if (!list?.some((d) => d.id === event.documentId)) {
        // A document we don't know yet (just uploaded, maybe in another tab): reload the list
        void queryClient.invalidateQueries({ queryKey: key });
        return;
      }
      queryClient.setQueryData<SpaceDocument[]>(key, (docs) =>
        docs?.map((d) =>
          d.id === event.documentId ? { ...d, status: event.status, errorMessage: event.error ?? null } : d,
        ),
      );
    });

    return () => source.close(); // leaving the page closes the connection
  }, [spaceId, queryClient]);
}

/** True when at least one document is ready, so there's something to ask about */
export function hasReadyDocument(documents: SpaceDocument[] | undefined): boolean {
  return Boolean(documents?.some((d) => d.status === "ready"));
}

export function useUploadPdf(spaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => {
      const form = new FormData();
      form.append("file", file);
      return api<{ documentId: string }>(`/spaces/${spaceId}/documents`, { method: "POST", body: form });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: documentsKey(spaceId) }),
  });
}

export function useAddText(spaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (fields: { title: string; text: string }) =>
      api<{ documentId: string }>(`/spaces/${spaceId}/documents`, { method: "POST", body: fields }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: documentsKey(spaceId) }),
  });
}

export function useDeleteDocument(spaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (documentId: string) => api(`/documents/${documentId}`, { method: "DELETE" }),
    onSuccess: (_, documentId) =>
      queryClient.setQueryData<SpaceDocument[]>(documentsKey(spaceId), (docs) =>
        docs?.filter((d) => d.id !== documentId),
      ),
  });
}

/**
 * Asks the API for a short-lived download link and opens it in a new tab.
 * The tab is opened right away (during the click), then pointed at the link: browsers
 * block tabs that open later, after an await.
 */
export async function openDocumentFile(documentId: string) {
  const tab = window.open("", "_blank");
  try {
    const { url } = await api<{ url: string }>(`/documents/${documentId}/file`);
    if (tab) {
      tab.opener = null; // the new tab can't reach back into this page
      tab.location.href = url;
    } else {
      window.location.href = url;
    }
  } catch (err) {
    tab?.close();
    throw err;
  }
}
