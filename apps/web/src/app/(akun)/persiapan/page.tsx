import type { Metadata } from "next";
import Link from "next/link";
import { requireAccount } from "@/auth/server";
import { pageTitle, textButton } from "@/components/styles";
import { id } from "@/messages/id";
import { SignOutButton } from "@/components/sign-out-button";
import { OnboardingForm } from "./onboarding-form";

const { meta, onboarding } = id;
export const metadata: Metadata = { title: `${onboarding.heading} | ${meta.title}` };

export default async function OnboardingPage() {
  await requireAccount("needs_onboarding");
  return (
    <>
      <h1 className={pageTitle}>{onboarding.heading}</h1>
      <p className="mt-3 text-lg leading-relaxed text-muted">{onboarding.intro}</p>
      <OnboardingForm />
      <SignOutButton />
      <Link href="/akun/hapus" className={`${textButton} mt-2`}>
        {id.deletion.heading}
      </Link>
    </>
  );
}
