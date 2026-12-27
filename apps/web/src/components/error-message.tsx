"use client";

import { useRouter } from "next/navigation";
import { startTransition } from "react";
import { id } from "@/messages/id";
import { primaryButton } from "./styles";

export function ErrorMessage({ reset }: Readonly<{ reset: () => void }>) {
  const router = useRouter();
  // The data comes from the server, so ask for it again before showing the page.
  const retry = () =>
    startTransition(() => {
      router.refresh();
      reset();
    });
  return (
    <div role="alert">
      <h1 className="text-3xl font-bold">{id.account.errorHeading}</h1>
      <p className="mt-3 text-lg text-muted">{id.account.errorHint}</p>
      <button type="button" className={`${primaryButton} mt-8`} onClick={retry}>
        {id.account.tryAgain}
      </button>
    </div>
  );
}
