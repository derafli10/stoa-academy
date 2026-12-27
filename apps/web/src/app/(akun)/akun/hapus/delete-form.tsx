"use client";

import { useActionState, useState } from "react";
import { deleteAccount } from "@/auth/actions";
import { dangerButton, field } from "@/components/styles";
import { SubmitButton } from "@/components/submit-button";
import { rememberDeletedLearner } from "@/learning/deleted-learner";
import { id } from "@/messages/id";

const { deletion: text } = id;

export function DeleteForm({ learnerId }: Readonly<{ learnerId: string | null }>) {
  const [error, action] = useActionState(deleteAccount, null);
  const [word, setWord] = useState("");

  return (
    <form
      action={action}
      onSubmit={() => {
        if (learnerId) rememberDeletedLearner(learnerId);
      }}
      className="mt-8"
    >
      <label className="block">
        <span className="font-semibold">{text.confirmLabel}</span>
        <input
          type="text"
          name="confirmation"
          required
          value={word}
          onChange={(event) => setWord(event.target.value)}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          aria-invalid={error === "confirmation"}
          aria-describedby={error ? "delete-error" : undefined}
          className={`${field} mt-1`}
        />
      </label>
      {error ? (
        <p id="delete-error" role="alert" className="mt-3 font-semibold text-miss">
          {text.errors[error]}
        </p>
      ) : null}
      <div className="mt-6">
        <SubmitButton className={dangerButton} pendingText={text.deleting}>
          {text.confirm}
        </SubmitButton>
      </div>
    </form>
  );
}
