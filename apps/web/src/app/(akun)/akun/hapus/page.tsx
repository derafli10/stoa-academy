import type { Metadata } from "next";
import Link from "next/link";
import { requireSignedIn } from "@/auth/server";
import { textButton } from "@/components/styles";
import { id } from "@/messages/id";
import { DeleteForm } from "./delete-form";

const { deletion: text, meta } = id;
export const metadata: Metadata = { title: `${text.heading} | ${meta.title}` };

export default async function DeleteAccountPage() {
  const account = await requireSignedIn();
  const isReady = account.status === "ready";
  return (
    <>
      <h1 className="text-3xl font-bold">{text.heading}</h1>
      <p className="mt-3 text-lg leading-relaxed">{text.intro}</p>

      <h2 className="mt-8 font-semibold">{text.removedHeading}</h2>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        {text.removed.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>

      <h2 className="mt-6 font-semibold">{text.keptHeading}</h2>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        {text.kept.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>

      <DeleteForm learnerId={isReady ? account.userId : null} />
      <Link
        href={isReady ? "/akun" : "/persiapan"}
        className={`${textButton} mt-6 inline-block`}
      >
        {text.cancel}
      </Link>
    </>
  );
}
