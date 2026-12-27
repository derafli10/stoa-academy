"use client";

import { useEffect } from "react";
import { takeDeletedLearner } from "@/learning/deleted-learner";
import { withoutLearner } from "@/learning/drafts";
import { useDrafts } from "@/learning/local-store";

/** Shown after an account is deleted. Removes the drafts of that learner from this device. */
export function ClearDrafts() {
  const [, updateDrafts] = useDrafts();
  useEffect(() => {
    const learnerId = takeDeletedLearner();
    if (learnerId) updateDrafts((drafts) => withoutLearner(drafts, learnerId));
  }, [updateDrafts]);
  return null;
}
