import Link from "next/link";
import { Brand } from "@/components/brand";
import { LegalLinks } from "@/components/legal-links";
import { LinkHint } from "@/components/link-hint";
import { SkipLink } from "@/components/page-frame";
import { nextButton, sectionTitle, textButton } from "@/components/styles";
import { LessonPreview } from "@/learning/lesson-preview";
import { Roadmap } from "@/learning/roadmap";
import { id } from "@/messages/id";

export default function HomePage() {
  const { home, login, sessions } = id;

  return (
    <div className="mx-auto max-w-6xl px-5 sm:px-8">
      <SkipLink />
      <header className="flex flex-wrap items-center justify-between gap-x-6 py-3 sm:py-5">
        <Brand href="/" />
        <Link href="/masuk" className={textButton}>
          {login.heading}
        </Link>
      </header>

      <main id="isi" tabIndex={-1} className="outline-none">
        <div className="grid grid-cols-[minmax(0,1fr)] items-center gap-x-14 gap-y-12 pt-8 pb-16 sm:pt-14 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:pb-24">
          <div>
            <h1 className="text-4xl leading-[1.1] font-extrabold tracking-tight sm:text-6xl">
              {home.heading}
            </h1>
            <p className="mt-5 max-w-prose text-lg leading-relaxed">{home.intro}</p>
            <Link href="/contoh" className={`${nextButton} mt-8 max-sm:w-full`}>
              {home.tryDemo}
              <LinkHint />
            </Link>
            <p className="mt-5 max-w-prose text-muted">{home.status}</p>
          </div>
          <LessonPreview />
        </div>

        <section aria-labelledby="steps" className="border-t border-line pt-10">
          <h2 id="steps" className={sectionTitle}>
            {home.stepsHeading}
          </h2>
          <ol className="mt-6 grid gap-x-10 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
            {home.steps.map(({ name, detail }, index) => (
              <li key={name} className="flex gap-4 lg:block">
                <span
                  aria-hidden="true"
                  className="font-head text-2xl leading-7 font-bold text-brand tabular-nums"
                >
                  {index + 1}
                </span>
                <div className="lg:mt-3">
                  <h3 className="text-lg font-semibold">{name}</h3>
                  <p className="mt-1 text-muted">{detail}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section
          aria-labelledby="unit"
          className="mt-16 grid grid-cols-[minmax(0,1fr)] gap-x-14 gap-y-6 rounded-2xl bg-sage p-5 sm:p-10 lg:grid-cols-2"
        >
          <div>
            <h2 id="unit" className="text-2xl leading-snug font-bold sm:text-3xl">
              {home.unitHeading}: <span lang="en">{home.unitTitle}</span>
            </h2>
            <p className="mt-3 max-w-prose text-lg">{home.unitSummary}</p>
          </div>
          <ol className="grid gap-3">
            {sessions.map(({ title, focus }, index) => (
              <li key={title} className="flex gap-3">
                <span aria-hidden="true" className="w-4 font-bold text-brand tabular-nums">
                  {index + 1}
                </span>
                <span>
                  <span lang="en" className="font-semibold">
                    {title}
                  </span>
                  <span className="block text-muted">{focus}</span>
                </span>
              </li>
            ))}
          </ol>
        </section>

        <Roadmap openText={home.phaseOpen} closedText={home.phaseClosed} />
      </main>

      <footer className="mt-16 border-t border-line py-6 text-sm leading-relaxed text-muted">
        <p className="max-w-prose">{home.disclaimer}</p>
        <LegalLinks />
      </footer>
    </div>
  );
}
