import type { Metadata } from "next";
import Link from "next/link";
import { requireAccount } from "@/auth/server";
import { primaryButton, textButton } from "@/components/styles";
import { currentUnit } from "@/learning/dashboard";
import { DashboardView } from "@/learning/dashboard-view";
import { Roadmap } from "@/learning/roadmap";
import { getDashboard } from "@/learning/server";
import { id } from "@/messages/id";

const { home, learn, meta } = id;
export const metadata: Metadata = { title: `${learn.dashboard} | ${meta.title}` };

export default async function DashboardPage() {
  const { timezone } = await requireAccount("ready");
  const { units, reviews } = await getDashboard();
  const current = currentUnit(units);
  const others = units.filter((unit) => unit !== current);

  return (
    <>
      <h1 className="text-3xl font-bold">{learn.dashboard}</h1>
      {current ? (
        <DashboardView
          sessions={current.sessions}
          unitHref={`/belajar/${current.unitCode}`}
          reviews={reviews}
          timeZone={timezone}
          reviewHref="/belajar/ulang"
          assessmentHref={
            current.status === "completed" ? undefined : `/belajar/${current.unitCode}#assessment`
          }
        />
      ) : (
        <>
          <p className="mt-4 text-lg text-muted">{learn.empty}</p>
          <Link href="/contoh" className={`${primaryButton} mt-6`}>
            {home.tryDemo}
          </Link>
        </>
      )}
      {others.length > 0 ? (
        <section aria-labelledby="other-units" className="mt-10">
          <h2 id="other-units" className="text-xl font-bold">
            {learn.otherUnits}
          </h2>
          <ul className="mt-3 border-t border-line">
            {others.map(({ unitCode, title, isOpen }) => (
              <li key={unitCode} className="border-b border-line py-3">
                {isOpen ? (
                  <Link href={`/belajar/${unitCode}`} lang="en" className={textButton}>
                    {title}
                  </Link>
                ) : (
                  <>
                    <span lang="en">{title}</span>
                    <span className="block text-muted">{learn.unitLocked}</span>
                  </>
                )}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <Roadmap />
    </>
  );
}
