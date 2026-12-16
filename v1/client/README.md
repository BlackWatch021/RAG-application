# Fine Print: frontend

The web app for the v1 document chatbot. Upload policies and manuals, ask questions in plain language, and get answers that cite the file and page. The Express API in [`../server`](../server) does the real work; this app only shows pages and calls it.

**Stack:** Next.js 16 (App Router) · TypeScript · Tailwind CSS v4 · shadcn/ui (Radix) · TanStack Query · react-markdown

## Run it

The API must be running first (`npm run dev` in `v1/server`, port 3001).

```bash
npm install
npm run dev        # http://localhost:3000
```

If the API runs somewhere else, copy `.env.local.example` to `.env.local` and change `API_URL`.

| Command | What it does |
|---|---|
| `npm run dev` | Development server with hot reload |
| `npm run build` | Production build (also type-checks) |
| `npm run lint` | ESLint |

## How it talks to the API

The browser never calls Express directly. It calls `/api/*` on this site, and [`next.config.ts`](next.config.ts) forwards each request to `API_URL`:

```
browser ── /api/spaces ──▶ Next.js (3000) ── /spaces ──▶ Express (3001)
```

To the browser it's **one site**, so the login cookie (httpOnly, set by Express) is a normal first-party cookie. That avoids cross-site cookie problems once the frontend and API are on different domains, and no CORS is needed.

Live updates use **SSE** (Server-Sent Events) through the same path:
- **Document status**: `EventSource` on `/api/spaces/:id/documents/events` (a GET, so the built-in browser client works and reconnects by itself)
- **Chat answers**: a POST, so `fetch()` reads the stream with [`readSse()`](src/lib/sse.ts)

## Folder map

```
src/
├── proxy.ts              route guard: no login cookie → /login (Next 16's "middleware")
├── app/                  pages (App Router)
│   ├── page.tsx          landing page
│   ├── (auth)/           /login and /signup, sharing one centred layout
│   ├── spaces/           /spaces list and /spaces/[spaceId] (documents + chat)
│   └── globals.css       Tailwind + the calm colour palette (light and dark)
├── components/
│   ├── ui/               shadcn components (generated, lightly used as-is)
│   ├── auth/ spaces/ documents/ chat/ layout/
│   └── providers.tsx     TanStack Query, themes, tooltips, toasts
├── hooks/                use-me, use-spaces, use-documents (+ live status), use-chat (streaming)
└── lib/                  api.ts (fetch wrapper), sse.ts (stream reader), types.ts, site.ts (app name)
```

## Design

Simple and calm: a warm off-white background, soft charcoal text, one muted sage accent, thin borders and lots of space. Dark mode follows the device setting (or pick it in the account menu). The colours are CSS variables in [`globals.css`](src/app/globals.css).
