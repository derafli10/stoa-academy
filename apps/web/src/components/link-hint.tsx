"use client";

import { useLinkStatus } from "next/link";

/** Place it inside a link. It shows that the next page is on its way. */
export function LinkHint() {
  const { pending } = useLinkStatus();
  return <span aria-hidden="true" className="link-hint" data-pending={pending ? "" : undefined} />;
}
