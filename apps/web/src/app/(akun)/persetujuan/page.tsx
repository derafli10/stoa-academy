import type { Metadata } from "next";
import Link from "next/link";
import { requireAccount } from "@/auth/server";
import { textButton } from "@/components/styles";
import { policyChanges } from "@/legal/version";
import { id } from "@/messages/id";
import { SignOutButton } from "../sign-out-button";
import { AcceptanceForm } from "./acceptance-form";

const { acceptance: text, meta } = id;
export const metadata: Metadata = { title: `${text.heading} | ${meta.title}` };

export default async function AcceptancePage() {
  await requireAccount("needs_acceptance");
  return (
    <>
      <h1 className="text-3xl font-bold">{text.heading}</h1>
      <p className="mt-3 text-lg leading-relaxed text-muted">{text.intro}</p>
      <h2 className="mt-8 font-semibold">{text.changesHeading}</h2>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        {policyChanges.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <AcceptanceForm />
      <p className="mt-8 text-muted">{text.decline}</p>
      <SignOutButton />
      <Link href="/akun/hapus" className={`${textButton} mt-2 inline-block`}>
        {id.deletion.heading}
      </Link>
    </>
  );
}
