import type { ReactNode } from "react";
import { id } from "@/messages/id";
import { Brand } from "./brand";
import { LegalLinks } from "./legal-links";

type Props = Readonly<{ width: string; mainClassName?: string; children: ReactNode }>;

/** Around pages that stand on their own, such as login and the legal texts. */
export function SitePage({ width, mainClassName = "", children }: Props) {
  return (
    <div className={`mx-auto flex min-h-dvh flex-col px-5 sm:px-8 ${width}`}>
      <SkipLink />
      <header className="border-b border-line py-3">
        <Brand href="/" />
      </header>
      <main id="isi" tabIndex={-1} className={`grow py-10 outline-none ${mainClassName}`}>
        {children}
      </main>
      <footer className="border-t border-line py-4">
        <LegalLinks />
      </footer>
    </div>
  );
}

export function SkipLink() {
  return (
    <a
      href="#isi"
      className="sr-only z-20 rounded-lg bg-brand px-5 py-3 font-semibold text-white focus:not-sr-only focus:absolute focus:top-2 focus:left-2"
    >
      {id.nav.skip}
    </a>
  );
}

/** Leaves room for the navigation at the bottom of a phone, except inside a session. */
export function Main({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <main
      id="isi"
      tabIndex={-1}
      className="flex grow flex-col pt-8 pb-28 outline-none has-data-focus-mode:p-0 sm:pt-10 sm:pb-16"
    >
      {children}
    </main>
  );
}
