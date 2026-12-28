"use client";

import Link from "next/link";
import { useActionState, useState, useSyncExternalStore } from "react";
import { finishOnboarding } from "@/auth/actions";
import { field, textLink } from "@/components/styles";
import { SubmitButton } from "@/components/submit-button";
import { id } from "@/messages/id";

const { legal, onboarding } = id;

const noChanges = () => () => undefined;
const deviceTimezone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

export function OnboardingForm() {
  const [error, action] = useActionState(finishOnboarding, null);
  // React clears a form after its action. Keep the answers in case saving fails.
  const [displayName, setDisplayName] = useState("");
  const [isAdult, setIsAdult] = useState(false);
  const [acceptsTerms, setAcceptsTerms] = useState(false);
  const timezone = useSyncExternalStore(noChanges, deviceTimezone, () => "");

  return (
    <form action={action} className="mt-8">
      <input type="hidden" name="timezone" value={timezone} />
      <label className="block">
        <span className="font-semibold">{onboarding.nameLabel}</span>
        <input
          type="text"
          name="displayName"
          maxLength={50}
          value={displayName}
          onChange={(event) => setDisplayName(event.target.value)}
          autoComplete="nickname"
          aria-describedby="name-help"
          className={`${field} mt-1`}
        />
      </label>
      <p id="name-help" className="mt-1 text-muted">
        {onboarding.nameHelp}
      </p>

      <h2 className="mt-8 font-semibold">{onboarding.dataHeading}</h2>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-muted">
        {onboarding.data.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <p className="mt-3 text-muted">{onboarding.unfinished}</p>

      <label className="mt-6 flex cursor-pointer items-start gap-3 text-lg">
        <input
          type="checkbox"
          name="isAdult"
          required
          checked={isAdult}
          onChange={(event) => setIsAdult(event.target.checked)}
          className="mt-1 size-5 shrink-0 accent-brand"
        />
        {onboarding.adult}
      </label>
      <div className="mt-4 flex items-start gap-3 text-lg">
        <input
          type="checkbox"
          id="accepts-terms"
          name="acceptsTerms"
          required
          checked={acceptsTerms}
          onChange={(event) => setAcceptsTerms(event.target.checked)}
          className="mt-1 size-5 shrink-0 accent-brand"
        />
        <div>
          <label htmlFor="accepts-terms" className="cursor-pointer">
            {onboarding.terms}
          </label>
          <p className="mt-1 text-base text-muted">
            {onboarding.termsHelp}{" "}
            <Link href="/ketentuan" target="_blank" className={textLink}>
              {legal.terms}
            </Link>{" "}
            {onboarding.and}{" "}
            <Link href="/privasi" target="_blank" className={textLink}>
              {legal.privacy}
            </Link>
            .
          </p>
        </div>
      </div>

      {error ? (
        <p role="alert" className="mt-6 font-semibold text-miss">
          {onboarding.errors[error]}
        </p>
      ) : null}
      <div className="mt-8">
        <SubmitButton pendingText={onboarding.saving}>{onboarding.finish}</SubmitButton>
      </div>
    </form>
  );
}
