# ADR-0006: Authentication, code structure, interface language and hosting

- Status: Accepted
- Date: 2026-12-26
- Decision owners: Project owner

## Context
The PRD left the login method and hosting provider open, described a larger repository layout than the MVP needs, and did not define the interface language.

## Options considered
- Login: email and password; Google plus email code; Google only.
- Structure: full monorepo; single application; light monorepo.
- Language: Indonesian; English; staged by phase.
- Hosting: free tiers; paid database during the pilot; local only.
- Development database: local Docker; separate hosted development project.

## Decision

### Login and roles
1. Google sign-in through Supabase Auth is the only login method in the MVP.
2. Roles are assigned on the server. New accounts are always learners.
3. Pilot exports use an anonymous code, not the account identity.
4. Login runs on the server. Session cookies are not readable by browser scripts, so browser code does not use a Supabase client.

Working assumption, not yet individually confirmed:

| Role | Access |
|---|---|
| Learner | Own data only |
| Calibration rater | Assigned samples with consent, without name or email |
| Admin | Content publishing and support, audited; no automatic access to learner writing |

### Code structure

```text
apps/web/                    learner application and server code
packages/assessment-engine/  scoring and MIE rules
packages/shared-types/       shared schemas and types
supabase/                    migrations, seed data, RLS policies
content/                     public content without answer keys
tests/                       RLS and end-to-end tests
docs/
```

Other PRD packages are added when needed. Initial tools are pnpm, Vitest and Playwright. Node.js and Next.js versions are chosen when the project is scaffolded.

### Interface language

| Element | P1 (MVP) | P2 | P3–P4 |
|---|---|---|---|
| Menus and buttons | Indonesian | Indonesian | Indonesian, English optional |
| Exercise instructions | Simple English with translation | English, translation on request | English |
| Explanations and feedback | Indonesian with English examples | Mixed | English |
| Consent and privacy | Indonesian | Indonesian | Indonesian |

Only the P1 column is built for the MVP. Interface text is kept separate from code. Assessment instructions are translated; stimuli and questions are not.

### Hosting
1. Vercel Hobby and Supabase Free, with the database in Singapore.
2. Database backups are taken manually and stored outside this public repository.

### Development and test environments

Changed by ADR-0009: the live project `stoa-dev` is the pilot database, and there is no hosted development project for now.

| Environment | Database | Data |
|---|---|---|
| Development | Separate Supabase Free project | Invented data only; may be reset at any time |
| Automated tests | Temporary Supabase stack in GitHub Actions | Invented fixtures only |
| Pilot | Its own Supabase Free project | Real learners |

- Docker is not required on the developer's computer.
- Schema changes reach the pilot project only as reviewed migrations that passed the automated tests.
- Test workflows never receive pilot credentials.

## Facts checked on 2026-12-26
Recheck before launch; these can change.

- Vercel Hobby is for personal or non-commercial use.
- Supabase Free pauses a project after one week of inactivity, includes 500 MB of database space and has no automatic backups. A project's region cannot be changed later.

Sources: [Vercel terms](https://vercel.com/legal/terms), [Vercel Hobby](https://vercel.com/docs/plans/hobby), [Supabase pricing](https://supabase.com/pricing), [Supabase regions](https://supabase.com/docs/guides/platform/regions).

## Consequences
- People without a Google account cannot register. Account recovery depends on Google.
- Google can block sign-in from in-app browsers, so learners need a prompt to open a regular browser.
- Automated tests use a test account that exists only in the development project and in GitHub Actions, never in the pilot project.
- Full database tests run only after a push. Scoring and MIE logic is also tested locally without a database.
- Development and pilot use both active projects that the Supabase Free plan allows.
- A backup and restore procedure must be written and tested before the pilot.
- A paid plan or another host is required before charging learners.

## Required before the pilot
- Ask Vercel whether a free pilot of a planned commercial product qualifies for Hobby.

## Revisit when
Payments are introduced, usage approaches the free limits, or learners cannot sign in with Google.
