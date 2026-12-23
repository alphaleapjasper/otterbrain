# OtterBrain

PSLE practice with a very patient otter called Kaki: Maths, Science and English for Primary 5 and 6.

- **River.** Each subject is a river. Every topic is a stretch of it, with four lessons and a checkpoint (6 of 10 to pass, 8 of 10 to jump ahead).
- **Second go.** A first miss gives a hint, not the answer. The working comes after another try.
- **Second catch.** Missed questions swim back after 1, 3, 7 and 16 days until they stick.
- **Papers.** Write on the page. Kaki reads the working, gives method marks and shows the Achievement Level.
- **Ask Kaki.** A hint first, then the full working, in English, Chinese, Malay or Tamil. Also inside lessons.
- **Weekly report.** One page for parents, ready to print.

Built with Next.js 16, Tailwind 4, Motion, Supabase and any OpenAI-compatible AI provider (OpenRouter by default).

**[Contribute](CONTRIBUTING.md)** · **[Host your own copy](docs/self-hosting.md)** · **[Report a security problem](SECURITY.md)**

## Try it

```bash
npm install && npm run dev     # http://localhost:3000, with sample questions and no sign-in
```

## Run everything locally

```bash
./build.sh          # Docker → local Supabase → dev server on :3210 (safe to rerun)
./stop.sh           # stops both; data is kept
./stop.sh --reset   # also wipes the local database
```

Put your AI key in `.env.local` as `AI_API_KEY`; `.env.example` lists every setting. With no key the app runs in **demo mode**: sample questions and replies, no sign-in.

- **After pulling changes:** `npx supabase migration up` adds new tables without touching data.
- **Sign-in emails** go to Mailpit at http://127.0.0.1:54324. Browse the database at http://127.0.0.1:54323.
- **Skip sign-in locally:** `DEV_SKIP_LOGIN=1` signs you in as a test student. Production builds ignore it.

> Run the Supabase CLI directly, not under the Intel `timeout` command, or it looks for an x64 binary that isn't installed.

## How it fits together

| Area | Where |
| --- | --- |
| Colours, buttons, motion | `app/globals.css`, `lib/motion.ts` |
| River map | `components/river/*`, `lib/game/river.ts` |
| Lessons, hints, results | `components/quiz/*`, `app/api/quiz/*` |
| Question bank and double-check | `lib/quiz/bank.ts`, `lib/quiz/verify.ts` |
| Second catch | `app/(app)/review`, `lib/review/*`, `app/api/review/*` |
| Progress saved to the account | `components/game/game-sync.tsx`, `lib/game/merge.ts`, `app/api/game` |
| Papers and marking | `components/papers/*`, `lib/papers/*`, `lib/al.ts` |
| Tutor | `components/tutor/*`, `app/api/tutor`, `lib/ai/prompts.ts` |
| Parent report | `app/(app)/report`, `lib/report.ts` |
| Plans and payment (off by default) | `lib/billing/*`, `app/api/billing/*`, `app/plan` |
| Schema and access rules | `supabase/migrations/*` |

**Question bank.** New questions are solved a second time without seeing the answer key, and only matching ones join the bank. Lessons are served from the bank, so they start straight away. When a topic runs low, a new set is written on the spot and checked afterwards. To stock topics ahead of time, set `CRON_SECRET`, restart, then:

```bash
node --env-file=.env.local scripts/stock-bank.mjs --lowest 4     # the 12 emptiest topics, two AI requests each
```

A scheduler can call `GET /api/cron/stock-bank` with `Authorization: Bearer <CRON_SECRET>`.

**Progress.** Changes are saved on the device first, then joined with the account's copy. Two devices never overwrite each other: totals keep the larger value, and choices follow the latest change.

**Answers stay on the server.** `quiz_keys`, `question_bank` and `review_items` have no access rules for signed-in users, so an answer only reaches the browser after a question is answered.

## The artwork

Every picture is modelled in code in `scripts/art` and rendered on the GPU, so it can be changed and rendered again.

```bash
./scripts/art/all.sh                                             # everything; safe to stop and rerun
node scripts/art/otter.mjs /tmp/art --draft --stills wave        # one quick draft
```

Kaki's poses are in `poses.mjs`, the river tiles in `scenes.mjs`, and the shapes in `glsl/`. Needs a Mac and ImageMagick.

## Checks

```bash
npm test && npm run typecheck && npm run lint && npm run build
node --env-file=.env.local scripts/e2e-local.mjs /tmp/kaki-e2e   # two real journeys, throwaway accounts, a little AI credit
node scripts/shots.mjs /tmp/shots phone,desktop light,dark learn=/learn me=/me
```

## Going live

Follow [Host your own copy](docs/self-hosting.md). To charge for a hosted copy, also read [Charging for a hosted copy](docs/hosting.md).

### Adding papers

Put source PDFs in `papers/`. School papers belong to their schools, so add only ones you have permission to use. That folder, `content/papers/<id>/` and the list of added papers, `content/papers/index.local.json`, are gitignored.

```bash
node --env-file=.env.local scripts/ingest-paper.mjs "papers/<file>.pdf" --school "Example Primary" --year 2026 \
  --level 6 --subject maths --exam Prelim --minutes 150 --total 100
```

Read the "Check these" list it prints, then review the question boxes at `/papers/dev/<id>`. Page reads are cached; `--reuse` merges again without calling the AI.

## Licence

[AGPL-3.0](LICENSE). You may use, change, host and charge for it. If you run a changed version for other people, you have to offer them its source. The licence covers the code and artwork, not the OtterBrain name, so give a changed public copy its own.

Not affiliated with MOE or SEAB, which runs the PSLE.
