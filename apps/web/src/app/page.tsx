import Link from "next/link";
import { LegalLinks } from "@/components/legal-links";
import { primaryButton, textButton } from "@/components/styles";
import { id } from "@/messages/id";

export default function HomePage() {
  const { home, login, meta, sessions } = id;

  return (
    <div className="mx-auto max-w-5xl px-5 py-6 sm:px-8 sm:py-10">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-lg font-bold text-brand">{meta.title}</p>
        <div className="flex items-center gap-4">
          <p className="rounded-full bg-sun px-3 py-1 text-sm font-semibold">{home.status}</p>
          <Link href="/masuk" className={textButton}>
            {login.heading}
          </Link>
        </div>
      </header>

      <main className="mt-14 grid gap-12 md:mt-24 md:grid-cols-2 md:gap-16">
        <div>
          <h1 className="text-4xl leading-tight font-bold text-balance sm:text-5xl">
            {home.heading}
          </h1>
          <p className="mt-5 max-w-prose text-lg leading-relaxed text-muted">{home.intro}</p>
          <Link href="/contoh" className={`${primaryButton} mt-8`}>
            {home.tryDemo}
          </Link>
        </div>

        <section aria-labelledby="unit-title">
          <p className="font-semibold text-brand">{home.unitLabel}</p>
          <h2 id="unit-title" lang="en" className="mt-1 text-2xl font-bold">
            {home.unitTitle}
          </h2>
          <p className="mt-2 text-muted">{home.unitSummary}</p>

          <ol className="mt-6 border-t border-line">
            {sessions.map((session, index) => (
              <li key={session.title} className="flex gap-4 border-b border-line py-4">
                <span
                  aria-hidden="true"
                  className="w-6 shrink-0 text-xl font-bold text-brand tabular-nums"
                >
                  {index + 1}
                </span>
                <div>
                  <h3 lang="en" className="font-semibold">
                    {session.title}
                  </h3>
                  <p className="text-muted">{session.focus}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </main>

      <footer className="mt-16 max-w-prose text-sm leading-relaxed text-muted">
        <p>{home.disclaimer}</p>
        <LegalLinks />
      </footer>
    </div>
  );
}
