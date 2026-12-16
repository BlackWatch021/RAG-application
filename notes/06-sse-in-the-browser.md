# 6. SSE in the browser: live status and streamed answers

## In one line

**SSE (Server-Sent Events) keeps one HTTP response open, and the server writes small messages into it whenever something happens. The browser reads them as they arrive.**

## Simple definitions

| Word | Meaning |
|---|---|
| **SSE** | A one-way stream from server to browser over normal HTTP. The response has `Content-Type: text/event-stream` and doesn't end straight away. |
| **Event** | One message in the stream: a name (`event: token`) and data (`data: "Yes"`), ended by a blank line. |
| **EventSource** | The browser's built-in SSE client. It opens a GET, reads events, and **reconnects by itself** if the connection drops. |
| **Stream reader** | Reading a `fetch()` response piece by piece as it arrives, instead of waiting for the whole thing. |
| **Keep-alive** | A comment line (`: keep-alive`) the server sends every 25 s, so proxies don't close a quiet connection. |
| **AbortController** | A way to cancel a `fetch()`. We use it for the Stop button. |

## What travels over the wire

```
event: token
data: "It depends"

event: token
data: ". Your spouse is covered…"

event: sources
data: [{"fileName":"health.pdf","page":2,"refs":[1,2]}]

event: done
data: {"messageId":15}
```

Analogy: a **live sports text feed**. You open the page once, and new lines keep appearing; you don't refresh.

## Two streams, two ways to read them

**1. Document status: `EventSource` (GET)**, in [`use-documents.ts`](../v1/client/src/hooks/use-documents.ts):

```ts
const source = new EventSource(`/api/spaces/${spaceId}/documents/events`);
source.addEventListener("snapshot", …);   // the full list, sent first (and after every reconnect)
source.addEventListener("status", …);     // one document changed: pending → processing → ready
return () => source.close();              // leaving the page closes it
```

Why a **snapshot first**? If the connection drops for 10 seconds, you might miss "ready". On reconnect, the snapshot catches you up, so the screen is never stuck on "Reading…".

**2. Chat answers: `fetch()` + our own reader (POST)**, in [`sse.ts`](../v1/client/src/lib/sse.ts):

`EventSource` can only do GET, and asking a question is a POST (it sends the question). So we read the response body ourselves:

```ts
const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
// keep adding pieces to a buffer; every "\n\n" marks the end of one complete event
```

Gotcha: network pieces **don't line up with events**. One piece can end halfway through `data: "Yes, den`. That's why the reader keeps a buffer and only handles text up to the last blank line.

## What the user sees

| Moment | Screen |
|---|---|
| Question sent, no words yet | "Searching your documents…" |
| First `token` arrives | The answer starts appearing, with a soft blinking cursor |
| `sources` | Chips under the answer: "📄 health.pdf · p. 2" |
| `done` | The turn joins the history; the "questions left today" count updates |
| Stop pressed | `AbortController` cancels the fetch → the server notices the closed connection, stops generating, and saves nothing |

## Checked through the `/api` proxy

Some proxies **buffer** responses: they wait for the whole thing and then send it at once, which kills streaming. Our server sends `Cache-Control: no-cache, no-transform` and `X-Accel-Buffering: no` to prevent that. We checked that events arrive one by one through Next.js's `/api` forwarding: status changes showed up seconds apart, as they happened.
