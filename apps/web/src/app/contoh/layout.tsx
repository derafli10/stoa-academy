import Link from "next/link";
import type { ReactNode } from "react";
import { Brand } from "@/components/brand";
import { Main, SkipLink } from "@/components/page-frame";
import { textButton } from "@/components/styles";
import { id } from "@/messages/id";

export default function SampleLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-6xl flex-col px-5 sm:px-8">
      <SkipLink />
      <header
        data-site-chrome
        className="flex flex-wrap items-center justify-between gap-x-6 border-b border-line py-3"
      >
        <Brand href="/contoh" />
        <Link href="/masuk" className={textButton}>
          {id.login.heading}
        </Link>
        <p className="basis-full text-sm text-muted">{id.learn.demo}</p>
      </header>
      <Main>{children}</Main>
    </div>
  );
}
