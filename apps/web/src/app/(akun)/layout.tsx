import type { ReactNode } from "react";
import { SitePage } from "@/components/page-frame";

export default function AccountLayout({ children }: Readonly<{ children: ReactNode }>) {
  return <SitePage width="max-w-xl">{children}</SitePage>;
}
