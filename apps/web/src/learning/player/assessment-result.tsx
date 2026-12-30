import Link from "next/link";
import type { Ref } from "react";
import { LinkHint } from "@/components/link-hint";
import { nextButton, sectionTitle, textButton } from "@/components/styles";
import type { AttemptResult } from "@/learning/assessment";
import { id } from "@/messages/id";
import { AnswerReview } from "./answer-review";
import { Passage } from "./passage";
import { Recording } from "./recording";
import { ResultLayout } from "./result-layout";

const { assessment: text, learn, player, recording: recordingText } = id;

type Props = Readonly<{
  form: string;
  result: AttemptResult;
  /** What happens next with the following form, if there is one. */
  nextForm: string | null;
  unitHref: string;
  headingRef: Ref<HTMLHeadingElement>;
}>;

export function AssessmentResult({ form, result, nextForm, unitHref, headingRef }: Props) {
  const { rawScore, maxScore, domains } = result;
  const explained = domains.filter(({ questions }) => questions.length > 0);
  const hasGrammarMiss = domains.some(
    ({ domain, questions }) =>
      domain === "GRA" &&
      questions.some(({ response, isCorrect }) => response !== null && !isCorrect),
  );

  return (
    <ResultLayout
      heading={text.resultHeading(form)}
      headingRef={headingRef}
      summary={
        <>
          <p className="mt-5 font-head text-2xl font-bold text-brand">
            {player.score(rawScore, maxScore)}
          </p>
          <p className="mt-1 text-muted">{text.resultNote}</p>
        </>
      }
      nextHeading={text.nextHeading}
      next={
        <>
          {nextForm ? <p className="mt-2 font-semibold">{nextForm}</p> : null}
          {hasGrammarMiss ? (
            <div className="mt-2">
              <p>{text.toReview}</p>
              <Link href="/belajar/ulang" className={textButton}>
                {learn.reviewSchedule}
              </Link>
            </div>
          ) : null}
          <Link href={unitHref} className={`${nextButton} mt-4 w-full`}>
            {text.backToUnit}
            <LinkHint />
          </Link>
        </>
      }
    >
      <section aria-labelledby="by-domain">
        <h2 id="by-domain" className={sectionTitle}>
          {text.byDomain}
        </h2>
        <dl className="mt-3 border-t border-line">
          {domains.map(({ domain, score, reason }) => (
            <div
              key={domain}
              className="flex flex-wrap justify-between gap-x-6 border-b border-line py-3"
            >
              <dt lang="en" className="font-semibold">
                {text.domains[domain]}
              </dt>
              <dd>
                {score ? (
                  text.domainScore(score.correct, score.total)
                ) : (
                  <span className="text-muted">
                    {text.notAssessed}
                    {reason ? `. ${text.reasons[reason]}` : null}
                  </span>
                )}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="explanations">
        <h2 id="explanations" className={sectionTitle}>
          {text.explanations}
        </h2>
        {explained.map(({ domain, passages, recordings, questions }) => (
          <section key={domain} aria-labelledby={`domain-${domain}`} className="mt-6">
            <h3 id={`domain-${domain}`} lang="en" className="text-lg font-bold text-brand">
              {text.domains[domain]}
            </h3>
            {passages.map((passage) => (
              <Passage key={passage} text={passage} className="mt-3" />
            ))}
            {recordings.map(({ assetPath, script }) => (
              <div key={assetPath}>
                <Recording assetPath={assetPath} />
                <h4 className="mt-4 font-semibold">{recordingText.script}</h4>
                <p lang="en" className="reading mt-1">
                  {script}
                </p>
              </div>
            ))}
            <ul>
              {questions.map((question) => (
                <AnswerReview key={question.itemVersionId} {...question} />
              ))}
            </ul>
          </section>
        ))}
      </section>
    </ResultLayout>
  );
}
