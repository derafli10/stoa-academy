# ADR-0010: Fixed recordings for Listening in the Unit Assessment

- Status: Accepted
- Date: 2026-12-30
- Decision owners: Project owner

## Context
The Unit Assessment for P1-U001 is live with Reading, Grammar and Vocabulary only. Listening counts only when every learner hears the same approved recording (Technical PRD, ASM-11). The voice of the learner's device is practice, not assessment.

What exists today:
- The database can describe a recording (`kind = 'audio'`, `asset_path`, `is_scorable`) and requires a path when it is scored. The script is stored apart and returned only after submission.
- The app refuses a scored recording, because it has no storage and no player.
- There is no Storage bucket. The Free plan includes 1 GB of storage, and 5 GB of cached plus 5 GB of uncached traffic a month.
- Two scripts and ten questions are drafted in the private content folder. They cannot be published as unscored items, because the result would reveal the script and the key.

## Options considered

**Voice**

| Option | For | Against |
|---|---|---|
| A. Open speech model, run once on the owner's computer, saved as a fixed file (Kokoro-82M) | Free; same voice for every unit; easy to redo one sentence; Apache 2.0 weights | Must be installed; British voices are graded B- at best by the model's authors; part of its training audio was made by other companies' speech models |
| B. A person reads the script | Most natural | Needs a good speaker, a quiet room, written permission, and the same person for later corrections |
| C. ElevenLabs free plan | Natural; nothing to install | No commercial use, attribution required, and a paid plan if the terms of the project change |

**Storage**

| Option | For | Against |
|---|---|---|
| A. Private Supabase bucket | Only learners who started the form can open the file; no new service | Needs an access rule and a separate backup |
| B. File in the app repository | Simplest | The repository is public, so anyone could hear the assessment (ADR-0002) |
| C. Public bucket | Better caching | Anyone with the address can listen before the test |

## Decision

**Recordings**
1. Use voice option A with one voice per script. The owner listened to two samples and chose `bm_george` for Form A and `bf_emma` for Form B, at speed 0.85. The app does not depend on this choice.
2. Each file is mono MP3, with a short silence at the start and even loudness. Target size: under 500 KB.
3. A person listens to the whole file against the script, especially names, days, room numbers and times, on a phone speaker and on headphones. The owner approves it before publication.
4. The master file, script, voice, model version and settings are kept in the private content folder. Credits say that the voice is computer-made.

**Storage and access**
5. Files go in a private bucket named `listening`, with only MP3 allowed and a size limit. The owner uploads them in the dashboard. The path contains the stimulus key and version. A file is never replaced; a correction is a new version.
6. A learner may read a file only if they have an attempt, open or completed, on a form that uses it. Learners cannot upload, change or delete files. There is no public access.
7. The server creates a temporary link with the learner's own login. No secret key is added to the app.

**Player in the test**
8. The Listening section shows the player first and the questions under it, so learners can read the questions before they press play. It never starts by itself.
9. Controls: play, pause, start again, and elapsed time. It has no speed control, because everyone must hear the same recording.
10. In P1, learners may play the recording as often as they need, and the page says so. Limits closer to IELTS can come in later phases.
11. The script is not shown during the test. It appears with the explanations after submission, together with the player.
12. If the recording does not load, the page says so and offers to try again. It never falls back to the device voice or the script. Answers in other sections stay saved.
13. A learner who cannot use audio can leave the section empty. The result then shows Listening as not assessed, as it does today for any section without answers.
14. The page keeps its first link while it works. Saving an answer refreshes the page data, and a new link each time would interrupt the sound and download the file again.

**Publication**
15. Listening arrives as version 2 of Form A and Form B, with 20 questions each. Published versions stay unchanged.
16. Learners who already started or completed version 1 stay on it. For them, Listening in that form stays not assessed.
17. Order: database change, app release, upload, then content publication by the owner. The publishing SQL stops if a recording named in the package is not in the bucket.

Sessions keep using the device voice for practice. Replacing it is separate work.

## Changes needed
- One migration: the bucket and its read rule. The learner functions and content tables stay the same.
- App: accept scored recordings, create the temporary link, and add the player to the test and the result.
- Tests: another learner, a learner without an attempt and a visitor cannot read the file; an owner of an attempt can; sound continues after an answer is saved; failed loading; keyboard and screen reader; 390 px screen.
- The test setups do not run Storage now: GitHub Actions leaves it out and PGlite does not have it. The implementation plan must start it in GitHub Actions and decide what PGlite can check.
- Content: two recordings, two new form versions, and the publishing SQL check.

## Consequences
- Each learner who submits version 1 before version 2 is live has no Listening result for that form. On 2026-12-29 nobody has started version 1 in P1-U001.
- A learner can still record the sound with another device. After submission, a learner can share the script. This is accepted for a low-stakes unit test.
- Database backups do not contain Storage files, so the private content folder must be backed up.
- Traffic estimate: at 500 KB, 5 GB is about 10,000 full downloads a month. The quota is shared with the rest of the database traffic.

## Not verified yet
- Whether learners find the voices clear. A separate speech recogniser wrote every name, day, room number and time in the samples correctly, and the owner accepted the sound.
- Whether the difficulty suits A2 learners.
- Whether playback works on the phones that learners use, especially iPhone.

## Sources
- [Kokoro-82M model card](https://huggingface.co/hexgrad/Kokoro-82M) and [voice grades](https://huggingface.co/hexgrad/Kokoro-82M/blob/main/VOICES.md)
- [ElevenLabs: publishing generated content](https://elevenlabs.io/docs/help-center/legal/can-i-publish-the-content-i-generate-on-the-platform)
- [Supabase Storage buckets](https://supabase.com/docs/guides/storage/buckets/fundamentals), [plan limits](https://supabase.com/docs/guides/platform/billing-on-supabase) and [backups](https://supabase.com/docs/guides/platform/backups)

## Revisit when
Traffic nears the free limit, a phase needs a limited number of plays, or the project becomes commercial.
