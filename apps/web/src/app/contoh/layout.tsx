import Link from "next/link";
import type { ReactNode } from "react";
import { id } from "@/messages/id";

export default function SampleLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <div className="mx-auto max-w-3xl px-5 pb-16 sm:px-8">
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 border-b border-line py-4">
        <Link href="/contoh" className="py-2 text-lg font-bold text-brand">
          {id.meta.title}
        </Link>
        <p className="text-sm text-muted">{id.learn.demo}</p>
      </header>
      <main className="pt-8">{children}</main>
    </div>
  );
}
