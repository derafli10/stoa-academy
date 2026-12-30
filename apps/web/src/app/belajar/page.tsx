import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireAccount } from "@/auth/server";
import { pageTitle, sectionTitle, textButton } from "@/components/styles";
import { openTest } from "@/learning/assessment";
import { AssessmentList, assessmentHref } from "@/learning/assessment-list";
import { currentUnit } from "@/learning/dashboard";
import { DashboardLoading, DashboardView } from "@/learning/dashboard-view";
import { EmptyPanel } from "@/learning/next-panel";
import { hasDueReview } from "@/learning/reviews";
import { Roadmap } from "@/learning/roadmap";
import { getAssessments, getDashboard, getReviewQueue, orUnknown } from "@/learning/server";
import { id } from "@/messages/id";

const { assessment, learn, meta } = id;
export const metadata: Metadata = { title: `${learn.dashboard} | ${meta.title}` };

export default async function DashboardPage() {
  // Outside the loading state, so a visitor without an account is still redirected.
  const { timezone } = await requireAccount("ready");
  return (
    <>
      <h1 className={`${pageTitle} mb-6`}>{learn.dashboard}</h1>
      <Suspense fallback={<DashboardLoading />}>
        <Dashboard timeZone={timezone} />
      </Suspense>
      <Roadmap />
    </>
  );
}

async function Dashboard({ timeZone }: Readonly<{ timeZone: string }>) {
  const queueRequest = orUnknown(getReviewQueue());
  const { units, reviews } = await getDashboard();
  const current = currentUnit(units);
  if (!current) return <EmptyPanel />;

  const others = units.filter((unit) => unit !== current);
  const unitHref = `/belajar/${current.unitCode}`;
  const [queue, assessments, earlierTests] = await Promise.all([
    queueRequest,
    orUnknown(getAssessments(current.unitCode)),
    // The second test opens days later, when the dashboard already shows the next unit.
    Promise.all(
      others
        .filter(({ status }) => status === "completed")
        .map(async ({ unitCode, title }) => {
          const test = openTest((await orUnknown(getAssessments(unitCode))) ?? []);
          return test ? [{ unitCode, title, form: test.form }] : [];
        }),
    ),
  ]);
  const dueReviews = queue ? queue.due.length : hasDueReview(reviews.nextAt) ? null : 0;

  return (
    <>
      <DashboardView
        title={current.title}
        sessions={current.sessions}
        unitHref={unitHref}
        reviews={reviews}
        timeZone={timeZone}
        reviewHref="/belajar/ulang"
        assessments={assessments}
        dueReviews={dueReviews}
        assessmentList={
          <>
            <AssessmentList assessments={assessments} unitHref={unitHref} timeZone={timeZone} />
            {earlierTests.flat().map(({ unitCode, title, form }) => (
              <p key={unitCode} className="mt-4">
                {assessment.earlier(form)}{" "}
                <Link
                  href={assessmentHref(`/belajar/${unitCode}`, form)}
                  lang="en"
                  className={textButton}
                >
                  {title}
                </Link>
              </p>
            ))}
          </>
        }
      />
      {others.length > 0 ? (
        <section aria-labelledby="other-units" className="mt-12">
          <h2 id="other-units" className={sectionTitle}>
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
    </>
  );
}
