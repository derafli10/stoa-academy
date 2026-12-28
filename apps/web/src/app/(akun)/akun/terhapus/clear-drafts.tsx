"use client";

import { useEffect } from "react";
import { withoutLearner } from "@/learning/drafts";
import { useDrafts } from "@/learning/local-store";

/** Removes the drafts of a deleted learner from this device. */
export function ClearDrafts({ learnerId }: Readonly<{ learnerId: string }>) {
  const [, updateDrafts] = useDrafts();
  useEffect(() => {
    updateDrafts((drafts) => withoutLearner(drafts, learnerId));
  }, [learnerId, updateDrafts]);
  return null;
}
