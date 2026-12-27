"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { primaryButton } from "./styles";

type Props = Readonly<{ children: ReactNode; pendingText: string; className?: string }>;

export function SubmitButton({ children, pendingText, className = primaryButton }: Props) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={className}>
      {pending ? pendingText : children}
    </button>
  );
}
