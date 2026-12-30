# Listening Recordings Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Learners hear a fixed, approved recording in the Unit Assessment, and Listening counts in the result.

**Architecture:** Recordings live in a private Supabase bucket. A read rule on `storage.objects` asks a database function whether the learner has an attempt that uses the file. The player asks a server action for a temporary link, made with the learner's own login, and keeps that link until it fails.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript, Zod, Tailwind 4, Supabase Postgres and Storage, Vitest, PGlite.

**Spec:** `docs/decisions/ADR-0010-listening-recordings.md`

## Global Constraints

- The repository is public. No real script, question, key or recording goes into it; fixtures are clearly fake (ADR-0002).
- Never connect development or test code to `stoa-dev` (ADR-0009).
- Bucket `listening`: private, only `audio/mpeg`, at most 1 MB per file. Learners can only read.
- File path: `{stimulusKey}/v{version}.mp3`. A file is never replaced.
- No secret key in the app. No new npm dependency.
- The player never starts by itself, has no speed control, and never falls back to the device voice or the script.
- P1 allows unlimited plays, and the page says so.
- Interface text is Indonesian and lives in `apps/web/src/messages/id.ts`.
- Published versions are not edited. Listening arrives as version 2 of both forms.
- Work on branch `feat/listening-recordings`. Push, open a PR and merge only when the owner asks. Merging to `main` releases the app.

## Review Focus

1. The link expires while a learner has paused: "Coba lagi" gets a new link and continues at the same second (Tasks 3 and 4).
2. A quick second tap, or pausing while the sound still loads, is not shown as a failure (Task 3).
3. Leaving the section while the sound plays: it stops (Task 4).
4. A learner who started version 1 opens the form after the release: the old message appears and nothing breaks (Task 2).
5. The files for Form A and Form B are swapped, or one is missing, at upload: publishing stops (Task 5).

## File Structure

| File | Responsibility |
|---|---|
| `supabase/migrations/20261230000000_listening_recordings.sql` | Create: bucket, `private.can_hear`, read rule |
| `tests/database/test-database.ts` | Modify: stand-in for the two Storage tables |
| `tests/database/fake-content.ts` | Modify: `withRecordings` |
| `tests/database/recordings.test.ts` | Create: who may read a file |
| `tests/supabase/stack.ts`, `tests/supabase/recordings.test.ts` | Modify, create: the same against real Storage |
| `.github/workflows/ci.yml` | Modify: start Storage |
| `apps/web/src/learning/assessment.ts` | Modify: read scored recordings |
| `apps/web/src/learning/recording.ts` | Create: states of the player, time text |
| `apps/web/src/learning/recording-actions.ts` | Create: the temporary link |
| `apps/web/src/learning/player/recording.tsx` | Create: the player |
| `assessment-player.tsx`, `assessment-result.tsx` in the same folder | Modify: show the player |
| `D:/Projects/stoa-content` (private) | Modify: recordings, form version 2, packaging |

---

### Task 1: Private bucket and read rule

**Files:** the migration, `test-database.ts`, `fake-content.ts`, both `recordings.test.ts`, `stack.ts`, `ci.yml`

**Interfaces:**
- Produces: `private.can_hear(p_path text) returns boolean`; policy `"Learners hear recordings of their own attempts"`; `withRecordings(bundle: FakeBundle): FakeBundle`, which gives every audio stimulus `isScorable: true` and `assetPath: "{stimulusKey}/v1.mp3"`.

- [ ] **Step 1: Extend the PGlite stand-in.** Add schema `storage` with usage for the API roles; `storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[])`; `storage.objects (id uuid default gen_random_uuid(), bucket_id text, name text, metadata jsonb)` with row level security on and all table rights granted to `anon` and `authenticated`, as Supabase does. The rule must do the refusing, not a missing grant.

- [ ] **Step 2: Write the failing database tests** in `tests/database/recordings.test.ts`. Use the setup of `assessment.test.ts` with `withRecordings(fakeUnit())`, and insert one object per form as the owner.

```ts
const files = (api = learner) =>
  api.read<{ name: string }>("select name from storage.objects order by name");
const fileA = { name: "FAKE-FORM-AUDIO-A/v1.mp3" };

it("shows no file before the learner starts the form", async () => {
  expect(await files()).toEqual([]);
});
it("shows only the file of the started form, also after submitting", async () => {
  const { attemptId } = await start();
  expect(await files()).toEqual([fileA]);
  await learner.submitAttempt(attemptId);
  expect(await files()).toEqual([fileA]);
});
it("shows nothing to another learner or a visitor", async () => {
  await start();
  expect(await files(other)).toEqual([]);
  expect(await queryAs(database, { role: "anon" }, "select name from storage.objects")).toEqual([]);
});
it("hides files in other buckets", async () => {
  await start();
  await database.exec("update storage.objects set bucket_id = 'other'");
  expect(await files()).toEqual([]);
});
it("refuses uploads by learners", async () => {
  await start();
  await expect(
    learner.read("insert into storage.objects (bucket_id, name) values ('listening', 'x.mp3')"),
  ).rejects.toThrow(/row-level security/);
});
it("scores Listening when the recording is fixed", async () => {
  const { attemptId } = await start();
  await learner.call("save_answer", attemptId, listening, "b");
  expect(await learner.submitAttempt(attemptId)).toMatchObject({ rawScore: 1, maxScore: 2 });
});
```

- [ ] **Step 3: Run** `pnpm vitest run tests/database/recordings.test.ts`. Expected: the tests that expect a file, and the bucket itself, fail.

- [ ] **Step 4: Write the migration.**
  - Insert the bucket: `('listening', 'listening', false, 1048576, array['audio/mpeg'])`.
  - `private.can_hear`: `language sql stable security definer set search_path = ''`. True when `auth.uid()` has an attempt with status `in_progress` or `completed` on a form whose items use a scorable stimulus with `asset_path = p_path`. Revoke from `public`; grant execute to `authenticated` only.
  - Policy on `storage.objects` `for select to authenticated using (bucket_id = 'listening' and private.can_hear(name))`. No other policy.

- [ ] **Step 5: Run** `pnpm test`. Expected: all pass.

- [ ] **Step 6: Test with real Storage.** Remove `storage-api` from the `--exclude` list in `ci.yml`; keep `imgproxy` excluded. In `stack.ts` add `sign(path: string): Promise<ApiResponse>` to `client`, which posts `{ expiresIn: 60 }` to `/storage/v1/object/sign/listening/{path}`, and `uploadRecording(path: string, bytes: Uint8Array): Promise<number>`, which posts with the secret key and `content-type: audio/mpeg`. In `tests/supabase/recordings.test.ts` publish `withRecordings(fakeUnit())` after renaming `U001` to `U098`, `FAKE-FORM-AUDIO` to `FAKE-RECORDING` and `fake-academic` to `fake-recordings` in its JSON, so it cannot clash with the other files. Assert:
  - before starting, `ana.sign(path)` has status 400 or higher;
  - after `start_attempt`, status is 200, and fetching `{apiUrl}/storage/v1{signedURL}` returns the same bytes with `content-type: audio/mpeg`;
  - `budi.sign(path)` and `anonymous.sign(path)` have status 400 or higher;
  - a plain fetch of `/storage/v1/object/public/listening/{path}` has status 400 or higher.

- [ ] **Step 7: Commit** `feat: store listening recordings privately`. This computer has no Supabase stack, so Step 6 is proven only by the `database` job on the PR. If the migration fails there because the Storage tables do not exist yet, stop and report it.

---

### Task 2: Read scored recordings

**Files:** `apps/web/src/learning/assessment.ts`, `assessment.test.ts`

**Interfaces:**
- Produces: `Section.recording?: string` (the asset path) and `DomainResult.recordings: readonly Readonly<{ assetPath: string; script: string }>[]`.

- [ ] **Step 1: Write the failing tests.** Use `const recorded = { kind: "audio", isScorable: true, assetPath: "FAKE/v1.mp3" }`.
  - `readAttempt`: two LIS items with `recorded` form one section `{ domain: "LIS", isScorable: true, recording: "FAKE/v1.mp3" }`.
  - `readAttempt`: LIS items with different paths form two sections.
  - `readAttempt`: `{ ...recorded, assetPath: null }` throws.
  - `readAttempt`: the existing `silent` stimulus still gives `isScorable: false` and no `recording` (Review Focus 4).
  - `readAttemptResult`: two LIS items with `recorded` and `transcript: "Zorp blip."` give `recordings: [{ assetPath: "FAKE/v1.mp3", script: "Zorp blip." }]`, a score, and `reason: null`.
  - `readAttemptResult`: when all of them are omitted, `score` is `null` and `reason` is `"noAnswer"`.
  - `readAttemptResult`: with `silent`, `recordings` is `[]`, so the script of an unscored recording is not passed on.

- [ ] **Step 2: Run** `pnpm vitest run apps/web/src/learning/assessment.test.ts`. Expected: FAIL.

- [ ] **Step 3: Implement.** Audio becomes `{ kind, isScorable: boolean, assetPath: string | null }` with a refinement: scorable requires a path. The result schema gains `transcript: z.string().nullish()`. Replace the comment that says recordings have no storage.

- [ ] **Step 4: Run** the same command and `pnpm typecheck`. Expected: PASS.

- [ ] **Step 5: Commit** `feat: read scored recordings in assessments`

---

### Task 3: Player states and the temporary link

**Files:** `apps/web/src/learning/recording.ts`, `recording.test.ts`, `recording-actions.ts`, `server.ts`

**Interfaces:**
- Produces:
  - `type RecordingState = "loading" | "ready" | "playing" | "failed"`
  - `type RecordingEvent = "loaded" | "played" | "paused" | "ended" | "broken" | "retried"`
  - `nextRecordingState(state: RecordingState, event: RecordingEvent): RecordingState`
  - `isRealPlayError(cause: unknown): boolean`
  - `timeText(seconds: number): string`
  - `getRecordingLink(path: string): Promise<string | null>` in `server.ts`
  - server action `recordingLink(path: string): Promise<string | null>`

- [ ] **Step 1: Write the failing tests.**

```ts
it.each([
  ["loading", "loaded", "ready"],
  ["ready", "played", "playing"],
  ["playing", "paused", "ready"],
  ["playing", "ended", "ready"],
  ["loading", "broken", "failed"],
  ["ready", "broken", "failed"],
  ["playing", "broken", "failed"],
  ["failed", "retried", "loading"],
  // Late events of the old link must not hide the failure.
  ["failed", "paused", "failed"],
  ["failed", "loaded", "failed"],
  // A browser can report the length again while the sound plays.
  ["playing", "loaded", "playing"],
] as const)("%s + %s = %s", (state, event, next) => {
  expect(nextRecordingState(state, event)).toBe(next);
});
it("does not treat an interrupted start as a failure", () => {
  expect(isRealPlayError(new DOMException("", "AbortError"))).toBe(false);
  expect(isRealPlayError(new DOMException("", "NotSupportedError"))).toBe(true);
});
it.each([[0, "0:00"], [31.6, "0:31"], [65, "1:05"], [NaN, "0:00"]])("%s is %s", (s, text) => {
  expect(timeText(s)).toBe(text);
});
```

- [ ] **Step 2: Run** `pnpm vitest run apps/web/src/learning/recording.test.ts`. Expected: FAIL.

- [ ] **Step 3: Implement.** `getRecordingLink` uses `learnerClient()` and `storage.from("listening").createSignedUrl(path, 10_800)` (3 hours). On an error it logs `console.error("Recording link failed", { status })`, without the path or link, and returns `null`. The action checks the path with `z.string().regex(/^[A-Z0-9-]+\/v\d+\.mp3$/)`, calls it, and does not revalidate any page.

- [ ] **Step 4: Run** the same command, `pnpm typecheck` and `pnpm lint`. Expected: PASS.

- [ ] **Step 5: Commit** `feat: create temporary links for recordings`

---

### Task 4: The player in the test and the result

**Files:** `apps/web/src/learning/player/recording.tsx`, `assessment-player.tsx`, `assessment-result.tsx`, `messages/id.ts`, `docs/architecture/database-schema.md`

**Interfaces:**
- Consumes: everything produced by Tasks 2 and 3.
- Produces: `Recording({ assetPath }: Readonly<{ assetPath: string }>)`

- [ ] **Step 1: Add the texts** to `id.ts` under `recording`:

```ts
recording: {
  label: "Rekaman",
  play: "Putar rekaman",
  pause: "Jeda",
  restart: "Dari awal",
  loading: "Memuat rekaman…",
  time: (now: string, total: string) => `${now} dari ${total}`,
  note: "Baca soalnya dulu, lalu putar rekaman. Kamu boleh memutarnya berkali-kali. Suaranya dibuat dengan komputer.",
  failed: "Rekaman belum bisa dimuat. Cek koneksimu, lalu coba lagi. Jawabanmu di bagian lain tetap tersimpan.",
  retry: "Coba lagi",
  script: "Teks rekaman",
},
```

- [ ] **Step 2: Build `Recording`.** Decisions:
  - It asks for the link once when it appears, not when play is pressed: Safari can block sound that starts after waiting for a server. The link stays in component state, so page refreshes after saving an answer do not change it.
  - One `<audio preload="metadata">` without native controls, because native controls can offer speed and download.
  - Play and pause are one button whose text changes; "Dari awal" goes to 0 and keeps playing or pausing as it was. Both use `secondaryButton`, so "Lanjut" stays the main action.
  - The time is plain text, not a live region, so a screen reader is not interrupted every second. The failure message has `role="alert"`.
  - A `null` link, an `error` event of the audio, or a real play error leads to `failed`. "Coba lagi" asks for a new link and restores the last position after loading.
  - When the component goes away, it pauses the sound.

- [ ] **Step 3: Use it.** In `Sections`, show `<Recording key={section.recording} assetPath={section.recording} />` and the note above the questions. On all sizes the control row stays visible at the top while scrolling (`sticky top-0`), so learners can replay beside question 5. In the result, show the recording, the script under the heading "Teks rekaman" with `lang="en"`, and then the explanations. The old "Bagian ini dilewati" message stays for unscored sections.

- [ ] **Step 4: Update `database-schema.md`:** the bucket, the read rule and `can_hear` in the access part; the Unit Assessment paragraph that says the app refuses scored recordings; and ASM-11 plus the new access tests in the test list.

- [ ] **Step 5: Run** `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`. Expected: all pass.

- [ ] **Step 6: Check in a browser** against the temporary PGlite server, extended with a stand-in for the sign and download addresses, using a fake recording. The checking script stays outside the repository. Pass means:
  - no sound before pressing play; the time runs; pause and "Dari awal" work;
  - answering a question while it plays does not stop or reload the sound, and the file is requested once;
  - moving to the next section stops the sound;
  - with the link refused, then allowed: the alert appears, and "Coba lagi" recovers at the same second;
  - all controls work with the keyboard and have a visible focus; nothing overflows at 390 px, and the sticky row does not cover a focused answer field;
  - the page source contains no script before submission; the result shows it after;
  - a version 1 attempt still shows its old screen.

- [ ] **Step 7: Commit** `feat: play recordings in the Unit Assessment`

---

### Task 5: Content package (private folder, not in this repository)

**Files:** in `D:/Projects/stoa-content`: `p1-u001/form-listening-draf.json`, `form-a.json`, `form-b.json`, `p1-u001/rekaman/`, `tools/paket.py`, `tools/tinjauan-form.py`, `README.md`

**Interfaces:**
- Consumes: the path format and bucket name from Global Constraints.

- [ ] **Step 1: Place the approved recordings** at `p1-u001/rekaman/{stimulusKey}/v1.mp3`, copied from the two approved samples. Keep the samples.
- [ ] **Step 2: Move the drafts into the forms.** Each audio stimulus gets `isScorable: true` and its `assetPath`. Both forms become version 2 with `blueprintVersion: "p1-u001-unit-2"`, and the five Listening questions come first. The 15 existing items stay unchanged at version 1.
- [ ] **Step 3: Make `paket.py` refuse** a scorable audio stimulus whose path is not `{stimulusKey}/v{version}.mp3` or whose local file is missing.
- [ ] **Step 4: Put a check before the publishing statement in `terbit.sql`.** A `do` block raises `rekaman {path} belum ada atau ukurannya berbeda` unless `storage.objects` has that name in bucket `listening` with `(metadata ->> 'size')::bigint` equal to the local file size. This also catches swapped files, because the two sizes differ.
- [ ] **Step 5: Test on the temporary database** that already holds the live content: without files nothing is published; with swapped files nothing is published; with the right files the result is `jumlah_terbit` = 14 (2 stimuli, 10 items, 2 forms), and 0 the second time. An all-correct account scores 20/20 on both forms. An account that started version 1 stays on it.
- [ ] **Step 6: Regenerate the review file** and have the owner approve the ten Listening questions, which were drafts until now.

---

### Task 6: Release, in this order

Each step needs the owner's go-ahead.

- [ ] **Step 1:** Open the PR. All jobs must pass, including the Storage tests that cannot run locally.
- [ ] **Step 2:** Apply the migration to `stoa-dev`. Then check, read-only, that the bucket is private and that `storage.objects` has exactly one policy.
- [ ] **Step 3:** Merge to `main`, which releases the app. The live forms look the same as before.
- [ ] **Step 4:** The owner drags the two folders, each with its `v1.mp3`, into the bucket in the dashboard. Avoid "Create folder": it may upload an empty file that this bucket refuses. Check the two paths, read-only, before the owner runs `terbit.sql`.
- [ ] **Step 5:** Check, read-only: both forms are at version 2 with 20 questions, version 1 is retired, and learner progress is unchanged. The owner plays a recording on a real phone, with iPhone as the priority. This needs an account that has started Form A.

## Accepted limits

- Someone who leaves Listening empty sees it as not assessed, but the overall score still counts those five questions, as for any empty section today.
- A temporary link works for anyone who has it, for at most three hours.
- The backup procedure is separate work. Until it exists, the recordings and the content folder exist only on the owner's computer and in the bucket.
