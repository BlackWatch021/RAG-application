"use client";
// The chosen colour palette: read from / saved to localStorage, applied as
// <html data-accent="ocean">, which globals.css turns into colours.
import { useCallback, useSyncExternalStore } from "react";
import { ACCENT_STORAGE_KEY, ACCENTS, type AccentId, DEFAULT_ACCENT } from "@/lib/accents";

const listeners = new Set<() => void>();

function current(): AccentId {
  const value = document.documentElement.dataset.accent;
  return ACCENTS.some((a) => a.id === value) ? (value as AccentId) : DEFAULT_ACCENT;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useAccent() {
  // useSyncExternalStore: React's way to read a value that lives outside React (here: the <html> tag)
  const accent = useSyncExternalStore(subscribe, current, () => DEFAULT_ACCENT);

  const setAccent = useCallback((id: AccentId) => {
    if (id === DEFAULT_ACCENT) delete document.documentElement.dataset.accent;
    else document.documentElement.dataset.accent = id;
    try {
      localStorage.setItem(ACCENT_STORAGE_KEY, id);
    } catch {
      // private mode / storage full: the colour still applies for this visit
    }
    listeners.forEach((l) => l());
  }, []);

  return { accent, setAccent };
}
