"use client";
// Who is logged in? Asks GET /api/me once and caches the answer for every component.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { ApiError, api } from "@/lib/api";
import type { User } from "@/lib/types";

export const meKey = ["me"] as const;

/**
 * The logged-in user. If the server says "not logged in" (401: the cookie expired or
 * is fake), it sends the user to /login.
 */
export function useMe() {
  const router = useRouter();
  const query = useQuery({
    queryKey: meKey,
    queryFn: () => api<{ user: User }>("/me").then((r) => r.user),
  });

  const unauthorised = query.error instanceof ApiError && query.error.status === 401;
  useEffect(() => {
    if (unauthorised) router.replace(`/login?next=${encodeURIComponent(window.location.pathname)}`);
  }, [unauthorised, router]);

  return query;
}

/** Logs out: the server clears the cookie, we forget every cached piece of data. */
export function useLogout() {
  const router = useRouter();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api("/auth/logout", { method: "POST" }),
    onSettled: () => {
      queryClient.clear();
      router.replace("/login");
    },
  });
}

/** "Jane" or, without a first name, the part of the email before the @ */
export function displayName(user: User): string {
  return user.firstName?.trim() || user.email.split("@")[0];
}
