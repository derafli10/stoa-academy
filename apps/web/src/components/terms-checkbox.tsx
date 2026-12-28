"use client";

import Link from "next/link";
import { useState } from "react";
import { policyVersion } from "@/legal/version";
import { id } from "@/messages/id";
import { textLink } from "./styles";

const { legal } = id;

/** Sends the version that this page showed, so a newer text is never accepted unseen. */
export function TermsCheckbox() {
  // React clears a form after its action. Keep the choice in case saving fails.
  const [accepted, setAccepted] = useState(false);
  return (
    <div className="flex items-start gap-3 text-lg">
      <input
        type="checkbox"
        id="accepts-terms"
        name="acceptsTerms"
        value={policyVersion}
        required
        checked={accepted}
        onChange={(event) => setAccepted(event.target.checked)}
        className="mt-1 size-5 shrink-0 accent-brand"
      />
      <div>
        <label htmlFor="accepts-terms" className="cursor-pointer">
          {legal.accept}
        </label>
        <p className="mt-1 text-base text-muted">
          {legal.readInNewTab}{" "}
          <Link href="/ketentuan" target="_blank" className={textLink}>
            {legal.terms}
          </Link>{" "}
          {legal.and}{" "}
          <Link href="/privasi" target="_blank" className={textLink}>
            {legal.privacy}
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
