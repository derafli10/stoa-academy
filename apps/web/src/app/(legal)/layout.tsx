import type { ReactNode } from "react";
import { SitePage } from "@/components/page-frame";

export default function LegalLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <SitePage width="max-w-3xl" mainClassName="legal-text">
      {children}
    </SitePage>
  );
}
