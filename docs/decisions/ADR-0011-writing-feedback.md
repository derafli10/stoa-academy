# ADR-0011: Writing feedback without storing the text

- Status: Accepted for development and demos; no provider is approved for learners
- Date: 2026-12-30
- Decision owners: Project owner

This ADR changes parts of ADR-0003. See "Changes to ADR-0003" below.

## Context
Session 5 of P1-U001 ends with one writing task: a paragraph of 60 to 80 words about a usual weekday. Today the text stays in the learner's browser, and the learner checks it with a checklist. The published privacy policy says that writing is never sent anywhere, and that no AI reads learners' work.

ADR-0003 chose GLM 5.3 free through OpenRouter and required us to read the provider's data agreement and acceptable use policy first. Those checks were done on 2026-12-30:

- GLM 5.3 free still has one provider, Decart, and is on OpenRouter's zero-data-retention list. Of the other free text models, only one made for tool calls is on that list.
- Decart's Acceptable Use Policy lists "evaluating learning outcomes" among high-risk uses. They are prohibited unless Decart agrees and the user can show full legal compliance.
- It is unclear whether ungraded comments on a practice paragraph count as that use. The internal 1–4 rating in ADR-0003 fits the description more closely.

## Options considered

**Provider**

| Option | For | Against |
|---|---|---|
| A. GLM 5.3 free through Decart | No cost | Needs written permission; one provider; 50 requests a day for the whole app |
| B. A low-cost paid model (Claude Haiku 5.5 or GLM 5.3 Flash) | Zero-retention routes; several providers; about US$1 for 1,000 requests (estimate) | Needs prepaid credit and the owner's approval |
| C. No AI, better program checks and checklist | Free; nothing is sent | Finds only simple things, such as length and time markers |

**Learner text**

| Option | For | Against |
|---|---|---|
| A. Never stored on our server | Least personal data; no deletion job for text; nothing in backups | Feedback does not follow the learner to another device; no samples for calibration |
| B. Stored for 30 days (ADR-0003) | Available on other devices; can be used for calibration with consent | More tables, rules and deletion duties |

## Decision
The owner chose GLM 5.3 free on 2026-12-30, and on the same day limited it to **development and demos**. It is not the provider for learners. No provider is chosen for them yet, so the feature stays off on the live site.

**Where GLM may run**
1. The program decides this on the server, from three settings. All other combinations are off:

   | Place | Needs |
   |---|---|
   | Sample unit `/contoh` | `WRITING_FEEDBACK` is `development` or `demo`, and the deployment is not Vercel production |
   | Signed-in learner pages | `WRITING_FEEDBACK` is `development`, the deployment is not Vercel production, and the database address is on the same computer |

   So GLM can never read the writing of an account in the pilot database.
2. Development and demos use invented text. The page says so before anything is sent. A demo shown to other people is still a use of Decart's service, so its written answer matters for that too. The question was sent to Decart on 2026-12-30. The answer is kept outside this repository.
3. A provider for learners needs a new decision by the owner, including cost. Changing the code to a paid model without that decision is not allowed.

**What the learner sees**
3. After writing, the learner may press "Minta umpan balik". It is optional and never blocks the session.
4. Before the first request, the learner sees what is sent, to whom and why, and agrees or declines. The choice is never pre-selected and can be withdrawn on the account page. Learners who decline keep the checklist.
5. The page asks learners not to include full names, addresses, phone numbers or other personal details.
6. The result has one strength, one or two things to improve, and one next step. Explanations are in Indonesian and quotations are in English. It is labelled "Umpan balik otomatis, bisa keliru".
7. Feedback gives hints. It does not rewrite the paragraph.
8. There is no score, level or IELTS band. Feedback changes no learning-outcome status, unit status or `mistake_log` record. LO-P1-WRI-01 stays NR.
9. Each learner may make three requests in 24 hours. The page shows how many are left. A failed request counts too, because otherwise one account could use up the daily limit of the whole app.
10. If feedback is unavailable, the page says so and shows the checklist. The text is never lost.

**Data**
11. The text goes from the browser to our server, and from there to the provider (OpenRouter and Decart in development and demos). Our server does not store it or write it to logs, error reports or analytics.
12. The text and its feedback are kept in the learner's browser, with the draft. "Hapus tulisan" deletes both, and so does deleting the account on that device.
13. The database keeps only a technical record: learner, item version, time, status, provider, model, prompt version, rubric version and failure code. It is deleted after 30 days, or with the account.
14. No internal rating is requested or stored. Nobody can compare it with human ratings yet, and it raises the policy question above.
15. No name, email, account ID or other learner identifier is sent.

**Request**
16. One server module holds everything about the provider. It takes a task, rubric criteria and a text, and returns feedback or a reason for failure.
17. Each request is limited to Decart, with fallbacks off, zero data retention on, data collection denied and all parameters required:

    ```json
    {
      "model": "z-ai/glm-5.3:free",
      "provider": {
        "only": ["decart"],
        "allow_fallbacks": false,
        "zdr": true,
        "data_collection": "deny",
        "require_parameters": true
      }
    }
    ```

18. The answer must follow a fixed JSON schema. The learner's text is marked as data, not instructions.
19. The key is a server environment variable, `OPENROUTER_API_KEY`. For learner pages, the database setting `ai_feedback_enabled` must also be 1. It is 0 by default, and setting it to 0 stops new requests at once.

**Checks**
20. Before sending, the program refuses text that is empty, shorter than 20 words, longer than 4,000 characters, mostly not English, or that contains an email address, a link or a phone number. A refusal here uses no quota.
21. After receiving, the program refuses an answer that breaks the schema, is too long, contains a link, mentions a score or band, or quotes words that are not in the learner's text. The learner then sees the checklist.
22. A failed request is not repeated automatically.

**Limits**
23. The learner pages stop at 40 requests a day in total, the setting that already exists. OpenRouter allows 50 a day and 20 a minute without purchased credit. The database counts requests under a lock.
24. The sample unit has no accounts, so it has no quota of its own. OpenRouter's limit applies there.

## Changes to ADR-0003

| ADR-0003 | Here |
|---|---|
| Records an internal 1–4 rating | No rating until human raters are available |
| Keeps writing for 30 days | Not stored on the server |
| Calibration samples with separate consent | Deferred; tests use invented paragraphs |
| Keeps feedback while the account is active | Kept on the learner's device only |

The other rules in ADR-0003 stay. `CLAUDE.md` asks for confidence and limitations for every evaluation. A confidence stated by the model is not evidence, so it is not recorded. The limitation is fixed: the evaluator is not validated. That rule needs a matching change when this ADR is accepted.

## Changes needed
- One migration: the technical record with row security, two functions to start and finish a request, quota settings and a new step in `purge_expired`. `writing_submissions`, `writing_submission_bodies`, `writing_feedback` and the calibration tables are not built.
- App: consent step, request button, result, account-page switch and the provider module.
- Before learners can use it: privacy policy and terms, with AI feedback, the provider as recipient, transfer abroad, retention, how to withdraw consent, and the statement about Decart's responsibility that its terms require. The version numbers change, so learners must accept the new texts.
- Documents: `database-schema.md`, `PROJECT_BASELINE.md` and `CLAUDE.md`.

## Before a demo
1. The owner creates the OpenRouter account and key, and sets the account to "ZDR only".
2. The owner has read Decart's answer.

## Before learners can use it, in this order
1. The owner chooses a provider and approves its cost.
2. The provider's terms and data agreement are checked for this use.
3. A test with 30 invented paragraphs, including correct ones, off-topic ones and ones that try to give the model instructions. A teacher judges the results. Proposed limits: no invented quotation, no score, and a wrong correction in at most 2 of 30.
4. Tests: refused without consent; refused after withdrawal; quotas under parallel requests; another learner's records stay hidden; the text never appears in the database or logs; every failure leads to the checklist.
5. New legal texts, approved by the owner, then release with the feature off, then switched on.

## Consequences
- Learners keep the checklist until a provider is chosen for them.
- Development and demos depend on one free provider that can disappear without notice.
- Results with GLM say nothing certain about another provider. The quality test must be repeated with the provider for learners.
- With three requests each, 13 learners can use the whole daily limit.
- The learner's text still leaves Indonesia. Decart lists its sub-processors in the USA.
- Decart does not treat input as confidential, and its terms allow retention where the law requires it. "Zero retention" is their commitment, and we cannot check it.
- A learner can call the finish function with a false status for their own request. This affects only the technical record.
- Without stored samples, we cannot measure quality on real learner writing. Learners can still tell us when feedback is wrong.

## Not verified yet
- Decart's answer, and whether an agreement also covers access through OpenRouter.
- That GLM accepts a request with reasoning turned off.
- The quality of the feedback for A2 writing, and the waiting time.
- How OpenRouter reports that no provider fits the rules. Its pages describe 404 and 503, so any error must lead to the checklist.
- Indonesian legal duties for sending data abroad. This has not had a legal review (ADR-0008).

## Sources
Read on 2026-12-30.
- [Decart Acceptable Use Policy](https://cogito.decart.ai/legal/aup), [API terms](https://cogito.decart.ai/legal/terms) and [data processing agreement](https://cogito.decart.ai/legal/dpa)
- OpenRouter: [terms](https://openrouter.ai/terms), [limits](https://openrouter.ai/docs/api-reference/limits), [zero data retention](https://openrouter.ai/docs/guides/features/zdr), [provider selection](https://openrouter.ai/docs/guides/routing/provider-selection), [structured outputs](https://openrouter.ai/docs/guides/features/structured-outputs) and [errors](https://openrouter.ai/docs/api-reference/errors)
- Model prices and the zero-retention list: [models](https://openrouter.ai/api/v1/models), [endpoints](https://openrouter.ai/api/v1/endpoints/zdr)

## Revisit when
Decart answers, a provider for learners is chosen, the free model disappears, the daily limit is reached often, or human raters are available.
