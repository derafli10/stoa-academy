"use client";

import { useCallback, useSyncExternalStore } from "react";
import { z } from "zod";
import type { Drafts } from "./drafts";
import { emptyProgress, parseProgress, type Progress } from "./progress";

/** A value that is saved in this browser and shared by the whole page. */
function createLocalStore<Value>(
  storageKey: string,
  empty: Value,
  parse: (stored: string | null) => Value,
) {
  const listeners = new Set<() => void>();
  // Also keeps the value when storage is unavailable.
  let current: { value: Value } | null = null;

  const read = (): Value => {
    if (current) return current.value;
    try {
      current = { value: parse(window.localStorage.getItem(storageKey)) };
    } catch {
      current = { value: empty };
    }
    return current.value;
  };
  const write = (value: Value) => {
    current = { value };
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(value));
    } catch {
      // Storage is full or blocked. The value stays available until the page closes.
    }
    for (const listener of listeners) listener();
  };
  const onOtherTab = (event: StorageEvent) => {
    if (event.key !== storageKey && event.key !== null) return;
    current = null;
    for (const listener of listeners) listener();
  };
  const subscribe = (listener: () => void) => {
    if (listeners.size === 0) window.addEventListener("storage", onOtherTab);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
      if (listeners.size === 0) window.removeEventListener("storage", onOtherTab);
    };
  };

  /** The value is null while the page is still server-rendered. */
  return function useLocalStore() {
    const value = useSyncExternalStore<Value | null>(subscribe, read, () => null);
    const update = useCallback((change: (value: Value) => Value) => {
      write(change(read()));
    }, []);
    return [value, update] as const;
  };
}

/** Progress of the public sample unit. */
export const useProgress = createLocalStore<Progress>(
  "stoa-sample-progress:v1",
  emptyProgress,
  parseProgress,
);

const draftsSchema = z.record(z.string(), z.string());

/** Writing of signed-in learners and its feedback. Our server never stores either. */
export const useDrafts = createLocalStore<Drafts>(
  "stoa-drafts:v1",
  {},
  (stored) => (stored === null ? {} : draftsSchema.parse(JSON.parse(stored))),
);
