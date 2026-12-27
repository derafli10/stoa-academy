/**
 * Tells the login page whose drafts to remove from this device. The page cannot rely on
 * its address alone, because anyone could share a link to it.
 */
const storageKey = "stoa-deleted-learner";

export function rememberDeletedLearner(learnerId: string) {
  try {
    window.sessionStorage.setItem(storageKey, learnerId);
  } catch {
    // Storage is blocked, so this device has no saved drafts either.
  }
}

export function takeDeletedLearner(): string | null {
  try {
    const learnerId = window.sessionStorage.getItem(storageKey);
    window.sessionStorage.removeItem(storageKey);
    return learnerId;
  } catch {
    return null;
  }
}
