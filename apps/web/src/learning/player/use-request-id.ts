"use client";

import { useCallback, useRef } from "react";

/**
 * A retry after a lost connection must keep its request ID, so the database counts it once.
 * Call `clear` after a success, because the same answer may then be sent again on purpose.
 */
export function useRequestId() {
  const current = useRef<{ input: string; id: string } | null>(null);
  const idFor = useCallback((input: string) => {
    if (current.current?.input !== input) {
      current.current = { input, id: crypto.randomUUID() };
    }
    return current.current.id;
  }, []);
  const clear = useCallback(() => {
    current.current = null;
  }, []);
  return { idFor, clear };
}
