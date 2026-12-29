import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { parseDeletionReceipt, receiptCookie } from "@/auth/deletion-receipt";
import { pageTitle, primaryButton, textLink } from "@/components/styles";
import { id } from "@/messages/id";
import { DataLists } from "../data-lists";
import { ClearDrafts } from "./clear-drafts";

const { deletion, legal, meta } = id;
const text = deletion.receipt;
export const metadata: Metadata = { title: `${text.heading} | ${meta.title}` };

export default async function DeletedPage() {
  const receipt = parseDeletionReceipt((await cookies()).get(receiptCookie)?.value);
  if (!receipt) redirect("/masuk");
  const deletedAt = new Intl.DateTimeFormat("id-ID", {
    dateStyle: "long",
    timeStyle: "long",
    timeZone: receipt.timezone,
  }).format(new Date(receipt.deletedAt));

  return (
    <>
      <ClearDrafts learnerId={receipt.userId} />
      <h1 className={pageTitle}>{text.heading}</h1>
      <dl className="mt-6 space-y-3">
        <div>
          <dt className="font-semibold">{text.time}</dt>
          <dd>{deletedAt}</dd>
        </div>
        <div>
          <dt className="font-semibold">{text.reason}</dt>
          <dd>{text.ownRequest}</dd>
        </div>
        <div>
          <dt className="font-semibold">{text.account}</dt>
          <dd className="break-all">{receipt.userId}</dd>
        </div>
      </dl>
      <DataLists />
      <p className="mt-8">
        {text.contact}{" "}
        <Link href="/privasi" className={textLink}>
          {legal.privacy}
        </Link>
        .
      </p>
      <p className="mt-3">{text.keep}</p>
      <Link href="/" className={`${primaryButton} mt-8`}>
        {text.home}
      </Link>
    </>
  );
}
