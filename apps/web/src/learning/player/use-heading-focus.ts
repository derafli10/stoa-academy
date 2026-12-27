"use client";

import { useCallback, useRef } from "react";

/**
 * After a move, focus goes to the new heading so keyboard and screen-reader users follow.
 * The ref must stay the same function: otherwise React calls it again for the old heading
 * while the next screen is still loading.
 */
export function useHeadingFocus() {
  const isMoving = useRef(false);
  const headingRef = useCallback((heading: HTMLHeadingElement | null) => {
    if (heading && isMoving.current) {
      heading.focus();
      isMoving.current = false;
    }
  }, []);
  const setMoving = useCallback((moving: boolean) => {
    isMoving.current = moving;
  }, []);
  return [headingRef, setMoving] as const;
}
