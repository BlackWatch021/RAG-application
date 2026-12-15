// An in-process "notice board" for document status changes. The worker posts to it;
// every open status SSE connection listens and forwards the changes for its space.
// This works because the worker and the API run in the SAME process. With several
// servers, this would become Redis pub/sub (DESIGN.md Q11.2).
import { EventEmitter } from "node:events";
import type { DocumentStatus } from "./db/schema.ts";

export type StatusEvent = {
  documentId: string;
  spaceId: string;
  status: DocumentStatus;
  error?: string | null;
};

const bus = new EventEmitter();
bus.setMaxListeners(0); // one listener per open browser tab; no artificial cap

export function publishStatus(event: StatusEvent): void {
  bus.emit("status", event);
}

/** Calls `listener` on every status change. Returns a function that stops listening. */
export function onStatus(listener: (event: StatusEvent) => void): () => void {
  bus.on("status", listener);
  return () => bus.off("status", listener);
}
