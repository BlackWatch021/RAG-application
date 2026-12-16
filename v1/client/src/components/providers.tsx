"use client";
// Everything the whole app needs, wrapped once around every page (see app/layout.tsx):
//   - TanStack Query: fetches and caches server data (spaces, documents, messages)
//   - next-themes: light/dark mode, following the device setting
//   - Tooltip provider and the toast area (small pop-up messages)
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "next-themes";
import { useState } from "react";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ApiError } from "@/lib/api";

export function Providers({ children }: { children: React.ReactNode }) {
  // useState: one QueryClient per browser tab, created once (not on every render)
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000, // data counts as fresh for 30 s: no refetch on every click
            refetchOnWindowFocus: false,
            // Don't retry "not found" or "not logged in": retrying won't change the answer
            retry: (count, err) => !(err instanceof ApiError && err.status < 500) && count < 2,
          },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
        <TooltipProvider delayDuration={300}>
          {children}
          <Toaster position="top-center" />
        </TooltipProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
