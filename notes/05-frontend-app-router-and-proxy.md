# 5. The frontend: Next.js pages, client components and the `/api` proxy

## In one line

**Next.js builds the pages; the pages call the Express API through `/api/*` on the same site, and Next.js quietly forwards those calls, so the browser thinks it's all one website.**

## Simple definitions

| Word | Meaning |
|---|---|
| **App Router** | Next.js's way of making pages: a folder per URL. `src/app/spaces/page.tsx` is the page at `/spaces`. |
| **Dynamic route** | A folder in square brackets, like `spaces/[spaceId]/`. One file serves `/spaces/abc`, `/spaces/xyz`, and so on. |
| **Route group** | A folder in round brackets, like `(auth)/`. It groups files (here: one shared layout for login and signup) without appearing in the URL. |
| **Server component** | Runs on the server only; sends finished HTML. Can't use clicks or state. Our pages start as these. |
| **Client component** | A file that starts with `"use client"`. Runs in the browser too, so it can handle clicks, typing and live updates. |
| **Rewrite** | A rule that says "when someone asks for this URL, fetch it from that address instead". |
| **Proxy** (`proxy.ts`) | Code that runs before a page loads. Next.js 16 renamed "middleware" to "proxy". We use it as a quick login check. |
| **TanStack Query** | A library that fetches server data, caches it, and tracks "loading / error / done" for us. |

## Pages: server first, client where needed

Each page file is tiny and runs on the server. It hands over to a client component that does the interactive work:

```tsx
// src/app/spaces/[spaceId]/page.tsx (server component)
export default async function SpacePage({ params }) {
  const { spaceId } = await params;          // in Next 16, params is a Promise
  return <SpaceView spaceId={spaceId} />;    // "use client" component: documents + chat
}
```

Analogy: the server component is the **waiter bringing the plate**; the client component is the **food you can actually interact with** at the table.

## The `/api` trick (why the browser never calls Express directly)

```
browser ── GET /api/spaces ──▶ Next.js :3000 ── GET /spaces ──▶ Express :3001
```

The rule in `next.config.ts`:

```ts
rewrites: () => [{ source: "/api/:path*", destination: `${API_URL}/:path*` }]
```

**Why bother?** The login cookie. Express sets an httpOnly cookie (JavaScript can't read it, so it's safer). Browsers, especially Safari, block cookies from **another site** ("third-party cookies"). Once hosted, the frontend (Vercel) and the API (EC2) are different sites. Through `/api`, the cookie belongs to the frontend's own site, so it always works, and we need no CORS setup.

Analogy: instead of phoning a company's back office directly (which your phone might block), you call the front desk, and they transfer you.

## The login check (`proxy.ts`)

Before any `/spaces` page loads, `proxy.ts` asks one question: **is there a `token` cookie?** If not, go to `/login?next=/spaces/...`, and after logging in you come back.

It's only a quick first check. It can't tell a valid cookie from an expired one. The real check is the API: `GET /api/me` answers 401 for a bad cookie, and the page then sends you to `/login`.

Gotcha: the proxy runs **only on pages**, not on `/api/*`. Next.js holds request bodies that pass through the proxy in memory (max 10 MB), which would cut off PDF uploads.

## Data: TanStack Query

```ts
const spaces = useQuery({ queryKey: ["spaces"], queryFn: () => api("/spaces") });
// spaces.isPending → show grey skeletons · spaces.isError → show the message · spaces.data → the list
```

After a change (create, delete), we tell the cache "this list is out of date" (`invalidateQueries`), and it refetches. Live status updates write straight into the same cache (`setQueryData`), so every component showing that list updates at once.
