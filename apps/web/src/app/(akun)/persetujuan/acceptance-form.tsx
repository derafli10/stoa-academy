"use client";

import { useActionState } from "react";
import { acceptTerms } from "@/auth/actions";
import { SubmitButton } from "@/components/submit-button";
import { TermsCheckbox } from "@/components/terms-checkbox";
import { id } from "@/messages/id";

const { acceptance: text, legal } = id;

export function AcceptanceForm() {
  const [error, action] = useActionState(acceptTerms, null);
  return (
    <form action={action} className="mt-8">
      <TermsCheckbox />
      {error ? (
        <p role="alert" className="mt-6 font-semibold text-miss">
          {error === "save" ? text.failed : legal.errors[error]}
        </p>
      ) : null}
      <div className="mt-6">
        <SubmitButton pendingText={text.saving}>{text.accept}</SubmitButton>
      </div>
    </form>
  );
}
