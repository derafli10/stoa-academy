/** Drafts by key. Several people may share a device, so each draft belongs to one learner. */
export type Drafts = Readonly<Record<string, string>>;

export const draftKey = (learnerId: string, sessionId: number, blockKey: string) =>
  `${learnerId}/${sessionId}/${blockKey}`;

export const withoutLearner = (drafts: Drafts, learnerId: string): Drafts =>
  Object.fromEntries(Object.entries(drafts).filter(([key]) => !key.startsWith(`${learnerId}/`)));
