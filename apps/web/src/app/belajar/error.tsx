"use client";

import { ErrorMessage } from "@/components/error-message";
import { id } from "@/messages/id";

export default function LearnError({ reset }: Readonly<{ reset: () => void }>) {
  return <ErrorMessage reset={reset} hint={id.account.errorProgress} />;
}
