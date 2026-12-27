export type ReviewSelectionInput = Readonly<{
  /** Published review items that share the mistake's error pattern, in order. */
  pool: readonly string[];
  /** When each item was last used for this mistake. */
  seenAt: ReadonlyMap<string, Date>;
  /** Items currently open in the learner's other reviews. */
  openElsewhere: ReadonlySet<string>;
}>;

export type ReviewSelection = Readonly<{ itemKey: string; isRepeat: boolean }>;

export function selectReviewItem({
  pool,
  seenAt,
  openElsewhere,
}: ReviewSelectionInput): ReviewSelection | null {
  const available = pool.filter((itemKey) => !openElsewhere.has(itemKey));
  const unseen = available.find((itemKey) => !seenAt.has(itemKey));
  if (unseen !== undefined) return { itemKey: unseen, isRepeat: false };

  const time = (itemKey: string) => seenAt.get(itemKey)?.getTime() ?? 0;
  const oldest = available.toSorted((a, b) => time(a) - time(b))[0];
  return oldest === undefined ? null : { itemKey: oldest, isRepeat: true };
}
