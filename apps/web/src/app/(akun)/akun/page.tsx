import type { Metadata } from "next";
import Link from "next/link";
import { requireAccount } from "@/auth/server";
import { primaryButton, textButton } from "@/components/styles";
import { id } from "@/messages/id";
import { SignOutButton } from "../sign-out-button";

const { account: text, meta } = id;
export const metadata: Metadata = { title: `${text.heading} | ${meta.title}` };

export default async function AccountPage() {
  const { displayName } = await requireAccount("ready");
  return (
    <>
      <h1 className="text-3xl font-bold break-words">
        {displayName ? text.welcomeName(displayName) : text.welcome}
      </h1>
      <p className="mt-3 text-lg leading-relaxed text-muted">{text.ready}</p>
      <Link href="/belajar" className={`${primaryButton} mt-8`}>
        {text.learn}
      </Link>
      <SignOutButton />
      <Link href="/akun/hapus" className={`${textButton} mt-2 inline-block`}>
        {id.deletion.heading}
      </Link>
    </>
  );
}
