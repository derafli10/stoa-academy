import type { Metadata } from "next";
import Link from "next/link";
import { requireAccount } from "@/auth/server";
import { LegalLinks } from "@/components/legal-links";
import { SignOutButton } from "@/components/sign-out-button";
import { SubmitButton } from "@/components/submit-button";
import { column, pageTitle, secondaryButton, sectionTitle, textButton } from "@/components/styles";
import { withdrawFeedbackConsent } from "@/feedback/actions";
import { getFeedbackOffer } from "@/feedback/server";
import { id } from "@/messages/id";

const { account: text, feedback, meta } = id;
export const metadata: Metadata = { title: `${text.heading} | ${meta.title}` };

export default async function AccountPage() {
  const { displayName, timezone } = await requireAccount("ready");
  const offer = await getFeedbackOffer();
  const details = [
    { label: text.name, value: displayName || text.noName },
    { label: text.timezone, value: timezone },
  ];
  return (
    <div className={column}>
      <h1 className={pageTitle}>{text.heading}</h1>
      <p className="mt-3 text-lg text-muted">{text.ready}</p>
      <dl className="mt-8 border-t border-line">
        {details.map(({ label, value }) => (
          <div
            key={label}
            className="flex flex-wrap justify-between gap-x-6 border-b border-line py-4"
          >
            <dt className="text-muted">{label}</dt>
            <dd className="min-w-0 font-semibold break-words">{value}</dd>
          </div>
        ))}
      </dl>
      {offer?.consented ? (
        <form action={withdrawFeedbackConsent} className="mt-8">
          <h2 className={sectionTitle}>{feedback.account.heading}</h2>
          <p className="mt-1 text-muted">{feedback.account.agreed}</p>
          <SubmitButton pendingText={feedback.account.withdrawing} className={`${secondaryButton} mt-3`}>
            {feedback.account.withdraw}
          </SubmitButton>
        </form>
      ) : null}
      <SignOutButton />
      <Link href="/akun/hapus" className={`${textButton} mt-2`}>
        {id.deletion.heading}
      </Link>
      <div className="mt-10 border-t border-line pt-4">
        <LegalLinks />
      </div>
    </div>
  );
}
