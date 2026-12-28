import Link from "next/link";
import type { ReactNode } from "react";
import { LegalLinks } from "@/components/legal-links";
import { id } from "@/messages/id";

export default function LegalLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <div className="mx-auto max-w-3xl px-5 pb-16 sm:px-8">
      <header className="border-b border-line py-4">
        <Link href="/" className="inline-block py-2 text-lg font-bold text-brand">
          {id.meta.title}
        </Link>
      </header>
      <main className="legal-text pt-8">{children}</main>
      <footer className="mt-12 border-t border-line pt-4">
        <LegalLinks />
      </footer>
    </div>
  );
}
