"use client";

import { primaryButton } from "@/components/styles";
import { id } from "@/messages/id";

export default function AccountError({ reset }: Readonly<{ reset: () => void }>) {
  return (
    <div role="alert">
      <h1 className="text-3xl font-bold">{id.account.errorHeading}</h1>
      <p className="mt-3 text-lg text-muted">{id.account.errorHint}</p>
      <button type="button" className={`${primaryButton} mt-8`} onClick={reset}>
        {id.account.tryAgain}
      </button>
    </div>
  );
}
