import Link from "next/link";
import type { ReactNode } from "react";
import { textButton } from "@/components/styles";
import { id } from "@/messages/id";

export default function LearnLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <div className="mx-auto max-w-3xl px-5 pb-16 sm:px-8">
      <header className="flex items-center justify-between gap-6 border-b border-line py-4">
        <Link href="/belajar" className="py-2 text-lg font-bold text-brand">
          {id.meta.title}
        </Link>
        <Link href="/akun" className={textButton}>
          {id.account.heading}
        </Link>
      </header>
      <main className="pt-8">{children}</main>
    </div>
  );
}
