# ADR-0003: Writing/Speaking feedback, AI provider and privacy

- Status: Accepted
- Date: 2026-12-26
- Decision owners: Project owner

## Context
The PRD required human review of Writing and Speaking, but did not store the work a remote reviewer would need. The project owner chose automated evaluation built by Stoa. An unvalidated evaluator must not decide mastery, and speech transcripts cannot establish pronunciation errors.

## Options considered
- Review model: on-device human review; remote human review; automated evaluation; no review.
- Authority: feedback only; provisional rating; rating that sets learning-outcome status.
- Method: rules only; AI only; combined.
- Retention: none; temporary; until the learner deletes it.
- Provider: Claude Haiku 5.5, OpenAI, Gemini, GLM 5.3 through OpenRouter.

## Decision

### Evaluation
1. A combined evaluator is used:
   1. Program checks reject empty, too-short or non-English submissions.
   2. The AI gives feedback on the P1 rubric criteria.
   3. Program checks validate the output format and confirm that every quotation appears in the learner's text.
2. Learners see one strength, one or two improvements and a next step, labelled as automated feedback. They see no rating.
3. A 1–4 rating is recorded internally, with model, prompt and rubric versions, only for comparison with human ratings.
4. The evaluator never sets learning-outcome status, unlocks a phase, reports an IELTS band or writes to `mistake_log`. Writing and Speaking outcomes stay NR until the evaluator is validated.
5. If the AI is unavailable, the learner gets the self-checklist and keeps the submitted text.

### Provider
1. GLM 5.3 free (`z-ai/glm-5.3:free`) through OpenRouter, for development and the pilot.
2. Every request must enforce zero data retention. If no compliant provider is available, the request fails to the checklist.
3. The provider sits behind an isolated interface so that it can be replaced.
4. A paid fallback stays off unless the project owner approves it.

### Privacy
1. Learners consent before the first submission. Consent to use a sample for calibration is separate and never pre-selected.
2. Learners who decline can still study and use the checklist. Learners can delete a submission at any time.
3. Names, emails and account IDs are not sent to the provider. Learners are told not to include real names or personal details.
4. Submission text never enters logs, analytics or `mistake_log`.

## Working assumptions
Proposed defaults, not yet individually confirmed by the project owner:

- Writing ships first. No learner audio is uploaded until Speaking is designed and its privacy rules are approved.
- Writing is kept for 30 days and audio for 7 days, then deleted automatically.
- Feedback and internal ratings are kept while the account is active, without long quotations.
- Calibration samples are kept until calibration ends.
- Each learner may request three evaluations per day.
- The pilot is limited to people aged 18 or over.

## Facts checked on 2026-12-26
Recheck before launch; these can change.

- OpenRouter free models allow 20 requests per minute and 50 per day, or 1,000 per day after $10 of credits has been purchased. OpenRouter requires its users to be at least 18.
- GLM 5.3 free had one provider, Decart, and appeared in OpenRouter's zero-data-retention endpoint list.
- Decart's terms state that input and output are not used for training. They also state that input is not confidential and must not contain sensitive data, and they make the developer responsible for consent and AI disclosure.

Sources: [OpenRouter limits](https://openrouter.ai/docs/api-reference/limits), [OpenRouter terms](https://openrouter.ai/terms), [ZDR endpoints](https://openrouter.ai/api/v1/endpoints/zdr), [Decart terms](https://cogito.decart.ai/legal/terms), [Decart privacy](https://cogito.decart.ai/legal/privacy).

## Consequences
- The free endpoint can disappear without notice, so the checklist path is a required feature.
- Human raters are still needed to calibrate the evaluator.
- Automatic deletion, consent records and access control must be built and tested.

## Required before the pilot
- Read the Decart data processing agreement and acceptable use policy.
- Confirm whether the 18+ rules apply to end users of the application.
- Test GLM feedback on 20–30 invented paragraphs, rated by a teacher.
- Obtain legal review of consent, retention and Indonesian data-protection duties before public release. (Changed for the current release by ADR-0008.)

## Revisit when
Calibration results are available, the free endpoint changes, Speaking work starts, or users under 18 are admitted.
