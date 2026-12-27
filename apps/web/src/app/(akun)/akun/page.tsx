import type { Metadata } from "next";
import Link from "next/link";
import { requireAccount } from "@/auth/server";
import { primaryButton } from "@/components/styles";
import { id } from "@/messages/id";
import { SignOutButton } from "../sign-out-button";

const { account: text, home, meta } = id;
export const metadata: Metadata = { title: `${text.heading} | ${meta.title}` };

export default async function AccountPage() {
  const { displayName } = await requireAccount("ready");
  return (
    <>
      <h1 className="text-3xl font-bold break-words">
        {displayName ? text.welcomeName(displayName) : text.welcome}
      </h1>
      <p className="mt-3 text-lg leading-relaxed text-muted">{text.notConnected}</p>
      <Link href="/belajar" className={`${primaryButton} mt-8`}>
        {home.tryDemo}
      </Link>
      <SignOutButton />
    </>
  );
}
