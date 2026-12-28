import type { Metadata } from "next";
import Link from "next/link";
import { requireSignedIn } from "@/auth/server";
import { textButton } from "@/components/styles";
import { id } from "@/messages/id";
import { DataLists } from "../data-lists";
import { DeleteForm } from "./delete-form";

const { deletion: text, meta } = id;
export const metadata: Metadata = { title: `${text.heading} | ${meta.title}` };

const backTo = { ready: "/akun", needs_acceptance: "/persetujuan", needs_onboarding: "/persiapan" };

export default async function DeleteAccountPage() {
  const account = await requireSignedIn();
  return (
    <>
      <h1 className="text-3xl font-bold">{text.heading}</h1>
      <p className="mt-3 text-lg leading-relaxed">{text.intro}</p>
      <DataLists />
      <DeleteForm />
      <Link
        href={backTo[account.status]}
        className={`${textButton} mt-6 inline-block`}
      >
        {text.cancel}
      </Link>
    </>
  );
}
