"use client";

import { useCallback, useSyncExternalStore } from "react";
import { emptyProgress, parseProgress, type Progress } from "./progress";

const storageKey = "stoa-sample-progress:v1";
const listeners = new Set<() => void>();

// One snapshot for the whole page. It also keeps progress when storage is unavailable.
let current: Progress | null = null;

function read(): Progress {
  if (current) return current;
  try {
    current = parseProgress(window.localStorage.getItem(storageKey));
  } catch {
    current = emptyProgress;
  }
  return current;
}

function write(next: Progress) {
  current = next;
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(next));
  } catch {
    // Storage is full or blocked. Progress stays available until the page closes.
  }
  for (const listener of listeners) listener();
}

function onOtherTab(event: StorageEvent) {
  if (event.key !== storageKey && event.key !== null) return;
  current = null;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  if (listeners.size === 0) window.addEventListener("storage", onOtherTab);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener("storage", onOtherTab);
  };
}

/** Progress is null while the page is still server-rendered. */
export function useProgress() {
  const progress = useSyncExternalStore<Progress | null>(subscribe, read, () => null);
  const update = useCallback((change: (progress: Progress) => Progress) => {
    write(change(read()));
  }, []);
  return [progress, update] as const;
}
