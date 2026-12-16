"use client";
// Spaces: list, one space, create, update, delete. Each change refreshes the cached list.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { Space, SpaceType } from "@/lib/types";

export const spacesKey = ["spaces"] as const;
export const spaceKey = (id: string) => ["spaces", id] as const;

export function useSpaces() {
  return useQuery({
    queryKey: spacesKey,
    queryFn: () => api<{ spaces: Space[] }>("/spaces").then((r) => r.spaces),
  });
}

export function useSpace(id: string) {
  return useQuery({
    queryKey: spaceKey(id),
    queryFn: () => api<{ space: Space }>(`/spaces/${id}`).then((r) => r.space),
  });
}

export type SpaceFields = { name: string; type: SpaceType; instructions?: string };

export function useCreateSpace() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (fields: SpaceFields) =>
      api<{ space: Space }>("/spaces", { method: "POST", body: fields }).then((r) => r.space),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: spacesKey, exact: true }),
  });
}

export function useUpdateSpace(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (fields: Partial<SpaceFields>) =>
      api<{ space: Space }>(`/spaces/${id}`, { method: "PATCH", body: fields }).then((r) => r.space),
    onSuccess: (space) => {
      queryClient.setQueryData(spaceKey(id), space);
      queryClient.invalidateQueries({ queryKey: spacesKey, exact: true });
    },
  });
}

export function useDeleteSpace() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api(`/spaces/${id}`, { method: "DELETE" }),
    onSuccess: (_, id) => {
      queryClient.removeQueries({ queryKey: spaceKey(id) });
      queryClient.invalidateQueries({ queryKey: spacesKey, exact: true });
    },
  });
}
