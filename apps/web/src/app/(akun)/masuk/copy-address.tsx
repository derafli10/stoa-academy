"use client";

import { useState } from "react";
import { secondaryButton } from "@/components/styles";
import { id } from "@/messages/id";

const { login } = id;

export function CopyAddress() {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin + window.location.pathname);
      setState("copied");
    } catch {
      setState("failed");
    }
  };

  return (
    <>
      <button type="button" className={`${secondaryButton} mt-4`} onClick={() => void copy()}>
        {login.copy}
      </button>
      <p role="status" className="mt-2">
        {state === "copied" ? login.copied : null}
        {state === "failed" ? login.copyFailed : null}
      </p>
    </>
  );
}
