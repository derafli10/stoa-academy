import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { startGoogleLogin } from "@/auth/actions";
import { isInAppBrowser, parseLoginNotice } from "@/auth/rules";
import { getAccount } from "@/auth/server";
import {
  notice as noticeBox,
  pageTitle,
  panel,
  primaryButton,
  textButton,
  textLink,
} from "@/components/styles";
import { SubmitButton } from "@/components/submit-button";
import { id } from "@/messages/id";
import { CopyAddress } from "./copy-address";

const { login, meta } = id;
export const metadata: Metadata = { title: `${login.heading} | ${meta.title}` };

type Props = Readonly<{ searchParams: Promise<{ info?: string | string[] }> }>;

export default async function LoginPage({ searchParams }: Props) {
  const [account, query, requestHeaders] = await Promise.all([
    getAccount(),
    searchParams,
    headers(),
  ]);
  if (account.status !== "signed_out" && account.status !== "not_configured") redirect("/belajar");

  const notice = parseLoginNotice(query.info);
  const isConfigured = account.status === "signed_out";

  return (
    <>
      <h1 className={pageTitle}>{login.heading}</h1>
      {notice ? (
        <p role="status" className={`${noticeBox} mt-5`}>
          {login.notices[notice]}
        </p>
      ) : null}
      <p className="mt-4 text-lg leading-relaxed">{login.intro}</p>

      {isConfigured ? (
        <>
          {isInAppBrowser(requestHeaders.get("user-agent")) ? (
            <section aria-labelledby="in-app" className={`${panel} mt-6 sm:p-6`}>
              <h2 id="in-app" className="text-lg font-bold">
                {login.inAppHeading}
              </h2>
              <p className="mt-1">{login.inAppHint}</p>
              <CopyAddress />
            </section>
          ) : null}
          <div className="mt-6 rounded-2xl border border-line bg-white p-5 sm:p-7">
            <p className="font-semibold">{login.adultsOnly}</p>
            <h2 className="mt-5 text-base font-semibold">{login.dataHeading}</h2>
            <p className="mt-1">
              {login.data} {login.readFirst}{" "}
              <Link href="/privasi" className={textLink}>
                {id.legal.privacy}
              </Link>
              .
            </p>
            <form action={startGoogleLogin} className="mt-6">
              <SubmitButton className={`${primaryButton} w-full`} pendingText={login.opening}>
                {login.google}
              </SubmitButton>
            </form>
          </div>
        </>
      ) : (
        <>
          <p className="mt-3 text-lg leading-relaxed">{login.adultsOnly}</p>
          <p role="status" className={`${noticeBox} mt-6`}>
            {login.notConfigured}
          </p>
        </>
      )}
      <Link href="/contoh" className={`${textButton} mt-6`}>
        {id.home.tryDemo}
      </Link>
    </>
  );
}
