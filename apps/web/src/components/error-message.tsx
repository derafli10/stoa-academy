"use client";

import { id } from "@/messages/id";
import { Icon } from "./icons";
import { RetryButton } from "./retry-button";
import { column, pageTitle } from "./styles";

type Props = Readonly<{ reset: () => void; hint?: string }>;

export function ErrorMessage({ reset, hint = id.account.errorHint }: Props) {
  return (
    <div role="alert" className={column}>
      <Icon name="alert" className="size-8 text-miss" />
      <h1 className={`${pageTitle} mt-3`}>{id.account.errorHeading}</h1>
      <p className="mt-3 text-lg text-muted">{hint}</p>
      <RetryButton reset={reset} />
    </div>
  );
}
