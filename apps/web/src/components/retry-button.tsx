"use client";

import { useRouter } from "next/navigation";
import { startTransition } from "react";
import { id } from "@/messages/id";
import { primaryButton } from "./styles";

/** Asks the server for the page again. Pass `reset` to also leave an error screen. */
export function RetryButton({ reset }: Readonly<{ reset?: () => void }>) {
  const router = useRouter();
  const retry = () =>
    startTransition(() => {
      router.refresh();
      reset?.();
    });
  return (
    <button type="button" className={`${primaryButton} mt-6`} onClick={retry}>
      {id.account.tryAgain}
    </button>
  );
}
