"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Icon } from "@/components/icons";
import {
  column,
  nextButton,
  notice,
  pageTitle,
  panel,
  primaryButton,
  secondaryButton,
  stepTitle,
  textButton,
  textLink,
} from "@/components/styles";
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
import { ReadAndAnswer } from "./passage";
import { PlayerFrame } from "./player-frame";
import { Recording } from "./recording";
import { useHeadingFocus } from "./use-heading-focus";
import { useRequestId } from "./use-request-id";
import { useSavedAnswers } from "./use-saved-answers";

const { assessment: text, player, recording } = id;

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
    <div className={column}>
      <Link href={unitHref} className={textButton}>
        {text.backToUnit}
      </Link>
      <h1 className={`${pageTitle} mt-4`}>
        {text.heading}: {text.form(assessment.form)}
      </h1>
      <p className="mt-4 text-lg">{text.intro(assessment.questionCount)}</p>
      <div className={`${panel} mt-6`}>
        <ul className="grid gap-3">
          {text.rules.map((rule) => (
            <li key={rule} className="flex gap-2.5">
              <Icon name="check" className="mt-0.5 size-5 text-brand" />
              {rule}
            </li>
          ))}
        </ul>
        <button
          type="button"
          disabled={isStarting}
          className={`${nextButton} mt-6 max-sm:w-full`}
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
      </div>
      {hasOpenSessions ? <p className={`${notice} mt-6`}>{text.sessionsFirst}</p> : null}
      <Alert>{error}</Alert>
    </div>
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
    <PlayerFrame
      step={`${text.form(form)}. ${text.part(step + 1, total)}`}
      value={step + 1}
      max={total}
      exitHref={unitHref}
      exitText={text.exit}
      isWide={section?.passage !== undefined}
      status={
        <div role="status" className="mb-2 min-h-6">
          {state === null ? null : state === "failed" ? (
            <p className="font-semibold text-miss">
              {errorText(saved.error, text.saveState.failed)}{" "}
              {saved.canRetry ? (
                <button type="button" className={textLink} onClick={saved.saveNow}>
                  {text.saveAgain}
                </button>
              ) : null}
            </p>
          ) : (
            <p className="text-muted">{text.saveState[state]}</p>
          )}
        </div>
      }
      actions={
        <>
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
        </>
      }
    >
      {section ? (
        <>
          <h1
            ref={headingRef}
            key={step}
            lang="en"
            tabIndex={-1}
            className={stepTitle}
          >
            {text.domains[section.domain]}
          </h1>
          {section.isScorable ? (
            <ReadAndAnswer passage={section.passage}>
              {section.recording ? (
                <>
                  <p className="mt-4 max-w-prose text-lg leading-relaxed">{recording.note}</p>
                  <Recording key={section.recording} assetPath={section.recording} />
                </>
              ) : null}
              {section.questions.map(({ itemVersionId, question }, index) => (
                <fieldset
                  key={itemVersionId}
                  className="mt-10 first-of-type:mt-5"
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
            </ReadAndAnswer>
          ) : (
            <div className={`${notice} mt-5 flex gap-4 p-5 sm:p-6`}>
              <Icon name="headphones" className="mt-0.5 size-7 text-muted" />
              <div>
                <p className="text-lg font-semibold">{text.noRecordingHeading}</p>
                <p className="mt-1 max-w-prose">{text.noRecording}</p>
              </div>
            </div>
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
    </PlayerFrame>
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
      <h1 ref={headingRef} key="send" tabIndex={-1} className={stepTitle}>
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
