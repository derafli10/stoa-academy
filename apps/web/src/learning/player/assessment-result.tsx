import Link from "next/link";
import type { Ref } from "react";
import { primaryButton, textButton } from "@/components/styles";
import type { AttemptResult, ResultQuestion } from "@/learning/assessment";
import { id } from "@/messages/id";
import { Passage } from "./blocks";

const { assessment: text, learn, player } = id;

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
    <>
      <h1 ref={headingRef} tabIndex={-1} className="text-3xl font-bold outline-none">
        {text.resultHeading(form)}
      </h1>
      <p className="mt-6 text-2xl font-bold text-brand">{player.score(rawScore, maxScore)}</p>
      <p className="mt-1 text-muted">{text.resultNote}</p>

      <section aria-labelledby="by-domain" className="mt-8">
        <h2 id="by-domain" className="text-xl font-bold">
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

      {hasGrammarMiss ? (
        <p className="mt-6">
          {text.toReview}{" "}
          <Link href="/belajar/ulang" className={textButton}>
            {learn.reviewSchedule}
          </Link>
        </p>
      ) : null}
      {nextForm ? <p className="mt-2">{nextForm}</p> : null}

      <section aria-labelledby="explanations" className="mt-10">
        <h2 id="explanations" className="text-xl font-bold">
          {text.explanations}
        </h2>
        {explained.map(({ domain, passages, questions }) => (
          <section key={domain} aria-labelledby={`domain-${domain}`} className="mt-6">
            <h3 id={`domain-${domain}`} lang="en" className="text-lg font-bold text-brand">
              {text.domains[domain]}
            </h3>
            {passages.map((passage) => (
              <Passage key={passage} text={passage} />
            ))}
            <ul className="mt-2">
              {questions.map((question) => (
                <Explanation key={question.itemVersionId} {...question} />
              ))}
            </ul>
          </section>
        ))}
      </section>

      <Link href={unitHref} className={`${primaryButton} mt-10`}>
        {text.backToUnit}
      </Link>
    </>
  );
}

function Explanation({
  question,
  response,
  isCorrect,
  correctAnswers,
  rationale,
}: ResultQuestion) {
  return (
    <li className="border-b border-line py-4 last:border-b-0">
      <p lang="en" className="text-lg">
        {question.stem.replace("___", "_____")}
      </p>
      <p className="mt-1">
        {text.yourAnswer}{" "}
        {response === null ? (
          text.noAnswer
        ) : (
          <>
            <strong lang="en">{response}</strong>{" "}
            <span className={`font-semibold ${isCorrect ? "text-good" : "text-miss"}`}>
              {isCorrect ? player.correct : player.incorrect}
            </span>
          </>
        )}
      </p>
      {isCorrect ? null : (
        <p className="mt-1">
          {player.correctAnswer} <strong lang="en">{correctAnswers.join(" / ")}</strong>
        </p>
      )}
      <p className="mt-1 text-muted">{rationale}</p>
    </li>
  );
}
