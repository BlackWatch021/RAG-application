// Server-Sent Events: one long HTTP response the server keeps writing to.
// Each event looks like:   event: token\ndata: "Yes, dental"\n\n
import type { Response } from "express";
import { SSE_KEEPALIVE_MS } from "../config.ts";

export type SseStream = {
  send: (event: string, data: unknown) => void;
  close: () => void;
  /** True once the browser has gone (tab closed, navigated away). */
  readonly closed: boolean;
};

export function startSse(res: Response): SseStream {
  res.status(200);
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no"); // tells nginx not to hold events back
  res.flushHeaders();

  let closed = false;
  // A comment line every ~25 s, so proxies don't close an idle connection
  const keepAlive = setInterval(() => res.write(": keep-alive\n\n"), SSE_KEEPALIVE_MS);

  // res "close" fires when the connection ends, whether we ended it or the browser left
  res.on("close", () => {
    closed = true;
    clearInterval(keepAlive);
  });

  return {
    send(event, data) {
      if (closed) return;
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    },
    close() {
      clearInterval(keepAlive);
      if (!closed) res.end();
      closed = true;
    },
    get closed() {
      return closed;
    },
  };
}
