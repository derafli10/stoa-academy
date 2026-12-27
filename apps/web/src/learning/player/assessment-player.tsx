"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { primaryButton, secondaryButton, textButton } from "@/components/styles";
import {
  firstOpenSection,
  type Assessment,
  type Attempt,
  type AttemptResult,
} from "@/learning/assessment";
import { startAssessment, submitAssessment } from "@/learning/assessment-actions";
import { errorText, valueOf } from "@/learning/refusals";
import { id } from "@/messages/id";
import { AnswerField } from "./answer-field";
import { AssessmentResult } from "./assessment-result";
import { Passage } from "./blocks";
import { useHeadingFocus } from "./use-heading-focus";
import { useRequestId } from "./use-request-id";
import { useSavedAnswers } from "./use-saved-answers";

const { assessment: text, player } = id;

type Props = Readonly<{
  assessment: Assessment;
  /** Set while the learner is taking the form. */
  attempt: Attempt | null;
  /** Set after the form was sent. */
  result: AttemptResult | null;
  hasOpenSessions: boolean;
  nextForm: string | null;
  unitHref: string;
}>;

/** The page decides which of the three screens has data. This part keeps the focus moving. */
export function AssessmentPlayer(props: Props) {
  const { assessment, attempt, result, nextForm, unitHref } = props;
  const [headingRef, setMoving] = useHeadingFocus();
  if (result) {
    return (
      <AssessmentResult
        form={assessment.form}
        result={result}
        nextForm={nextForm}
        unitHref={unitHref}
        headingRef={headingRef}
      />
    );
  }
  if (attempt) {
    return (
      <Sections
        key={attempt.attemptId}
        attempt={attempt}
        form={assessment.form}
        unitHref={unitHref}
        headingRef={headingRef}
        setMoving={setMoving}
      />
    );
  }
  return <Intro {...props} setMoving={setMoving} />;
}

type Focus = Readonly<{
  headingRef: ReturnType<typeof useHeadingFocus>[0];
  setMoving: ReturnType<typeof useHeadingFocus>[1];
}>;

function Alert({ children }: Readonly<{ children: string | null }>) {
  return children ? (
    <p role="alert" className="mt-4 font-semibold text-miss">
      {children}
    </p>
  ) : null;
}

function Intro({
  assessment,
  hasOpenSessions,
  unitHref,
  setMoving,
}: Props & Pick<Focus, "setMoving">) {
  const [error, setError] = useState<string | null>(null);
  const [isStarting, startStarting] = useTransition();
  return (
    <>
      <p className="font-semibold text-brand">{text.heading}</p>
      <h1 className="mt-1 text-3xl font-bold">{text.form(assessment.form)}</h1>
      <p className="mt-6 text-lg">{text.intro(assessment.questionCount)}</p>
      <ul className="mt-4 list-disc space-y-2 pl-6">
        {text.rules.map((rule) => (
          <li key={rule}>{rule}</li>
        ))}
      </ul>
      {hasOpenSessions ? <p className="mt-6 rounded-lg bg-sun/20 p-4">{text.sessionsFirst}</p> : null}
      <Alert>{error}</Alert>
      <div className="mt-8 flex flex-wrap items-center gap-6">
        <button
          type="button"
          disabled={isStarting}
          className={primaryButton}
          onClick={() => {
            if (isStarting) return;
            setError(null);
            startStarting(async () => {
              setMoving(true);
              try {
                valueOf(await startAssessment(assessment.formId));
              } catch (cause) {
                setMoving(false);
                setError(errorText(cause, text.startError));
              }
            });
          }}
        >
          {isStarting ? text.starting : text.start}
        </button>
        <Link href={unitHref} className={textButton}>
          {text.backToUnit}
        </Link>
      </div>
    </>
  );
}

function Sections({
  attempt,
  form,
  unitHref,
  headingRef,
  setMoving,
}: Readonly<{ attempt: Attempt; form: string; unitHref: string }> & Focus) {
  const { attemptId, sections } = attempt;
  const [step, setStep] = useState(() => firstOpenSection(sections));
  const saved = useSavedAnswers(attempt);
  const { answers, state } = saved;
  const total = sections.length + 1;
  const section = sections[step];
  const firstNumber = sections
    .slice(0, step)
    .reduce((count, { questions, isScorable }) => count + (isScorable ? questions.length : 0), 1);

  const move = (target: number) => {
    setMoving(true);
    window.scrollTo({ top: 0 });
    setStep(target);
  };

  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <p id="step" className="text-muted">
          {text.form(form)}. {text.part(step + 1, total)}
        </p>
        <Link href={unitHref} className={textButton}>
          {text.exit}
        </Link>
      </div>
      <progress
        aria-labelledby="step"
        value={step + 1}
        max={total}
        className="progress-bar mt-1 block w-full"
      />

      <div className="mt-8 min-h-80">
        {section ? (
          <>
            <h1
              ref={headingRef}
              key={step}
              lang="en"
              tabIndex={-1}
              className="text-2xl font-bold outline-none"
            >
              {text.domains[section.domain]}
            </h1>
            {section.isScorable ? (
              <>
                {section.passage === undefined ? null : <Passage text={section.passage} />}
                {section.questions.map(({ itemVersionId, question }, index) => (
                  <fieldset
                    key={itemVersionId}
                    className="mt-10 first-of-type:mt-8"
                  >
                    <AnswerField
                      question={question}
                      number={firstNumber + index}
                      hasInstruction={
                        question.instruction !== section.questions[index - 1]?.question.instruction
                      }
                      response={answers.get(itemVersionId) ?? ""}
                      onChange={(response) =>
                        saved.answer(itemVersionId, response, question.options === undefined)
                      }
                    />
                  </fieldset>
                ))}
              </>
            ) : (
              <p className="mt-4 text-lg">{text.noRecording}</p>
            )}
          </>
        ) : (
          <SendStep
            attempt={attempt}
            answers={answers}
            headingRef={headingRef}
            onOpen={move}
            onSend={async (requestId) => {
              setMoving(true);
              try {
                await saved.flush();
                valueOf(await submitAssessment({ requestId, attemptId }));
              } catch (cause) {
                setMoving(false);
                throw cause;
              }
              window.scrollTo({ top: 0 });
            }}
          />
        )}
      </div>

      <div role="status" className="mt-6 min-h-6">
        {state === null ? null : state === "failed" ? (
          <p className="font-semibold text-miss">
            {errorText(saved.error, text.saveState.failed)}{" "}
            {saved.canRetry ? (
              <button type="button" className={textButton} onClick={saved.saveNow}>
                {text.saveAgain}
              </button>
            ) : null}
          </p>
        ) : (
          <p className="text-muted">{text.saveState[state]}</p>
        )}
      </div>

      <div className="mt-4 flex justify-between gap-4 border-t border-line pt-6">
        {step > 0 ? (
          <button type="button" className={secondaryButton} onClick={() => move(step - 1)}>
            {player.back}
          </button>
        ) : (
          <span />
        )}
        {section ? (
          <button type="button" className={primaryButton} onClick={() => move(step + 1)}>
            {player.next}
          </button>
        ) : null}
      </div>
    </>
  );
}

function SendStep({
  attempt,
  answers,
  headingRef,
  onOpen,
  onSend,
}: Readonly<{
  attempt: Attempt;
  answers: ReadonlyMap<number, string>;
  onOpen: (step: number) => void;
  onSend: (requestId: string) => Promise<void>;
}> &
  Pick<Focus, "headingRef">) {
  const [error, setError] = useState<string | null>(null);
  const [isSending, startSending] = useTransition();
  const request = useRequestId();
  const parts = attempt.sections.map(({ domain, isScorable, questions }, step) => ({
    step,
    name: text.domains[domain],
    total: isScorable ? questions.length : 0,
    empty: isScorable
      ? questions.filter(({ itemVersionId }) => !answers.get(itemVersionId)?.trim()).length
      : 0,
  }));
  const total = parts.reduce((sum, part) => sum + part.total, 0);
  const empty = parts.reduce((sum, part) => sum + part.empty, 0);

  return (
    <>
      <h1 ref={headingRef} key="send" tabIndex={-1} className="text-2xl font-bold outline-none">
        {text.sendHeading}
      </h1>
      <p className="mt-4 text-lg">{text.answered(total - empty, total)}</p>
      {empty > 0 ? (
        <>
          <p className="mt-2">{text.missing}</p>
          <ul className="mt-2">
            {parts
              .filter((part) => part.empty > 0)
              .map((part) => (
                <li key={part.step}>
                  <button type="button" className={textButton} onClick={() => onOpen(part.step)}>
                    {text.openPart(part.name, part.empty)}
                  </button>
                </li>
              ))}
          </ul>
        </>
      ) : null}
      <p className="mt-4 font-semibold">{text.final}</p>
      <Alert>{error}</Alert>
      <button
        type="button"
        disabled={isSending}
        className={`${primaryButton} mt-6`}
        onClick={() => {
          if (isSending) return;
          setError(null);
          startSending(async () => {
            try {
              await onSend(request.idFor(attempt.attemptId));
            } catch (cause) {
              setError(errorText(cause, text.sendError));
            }
          });
        }}
      >
        {isSending ? text.sending : text.send}
      </button>
    </>
  );
}
