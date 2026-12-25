---
name: verify
description: Run OtterBrain and confirm a change works in a real browser on phone and desktop, alongside tests, types and lint. Use before committing or calling any change to the app done.
---

# Verify an OtterBrain change

Work from the repo root. Report the ✓/✗ lines and the test summary as printed, and look at the screenshots yourself before calling the change done. Don't edit a check in the same change it judges, unless the behaviour was meant to change; then say so.

## 1. Fast checks and the demo server, at the same time

```sh
npm test & npm run typecheck & npm run lint & .claude/skills/verify/demo.sh start & wait
```

`wait` hides exit codes, so read each result. Tests, types and lint take about 5 seconds.

Next.js allows one dev server per folder. If the start fails because `./build.sh` is already running, ask before stopping the user's server.

`papers.test.ts` also reads the gitignored folders in `content/papers/`. If it fails on a missing `manifest.json` there, that is an unfinished import on this machine, not your change. Say so and carry on.

## 2. The student journey (10 seconds)

```sh
node .claude/skills/verify/journey.mjs /tmp/otterbrain-verify
```

It walks a new student through the welcome, a lesson with one miss, the finished lesson and a paper, on phone and desktop. It fails on page errors, failed requests and console errors. Then open the screenshots in the folder it prints.

The sample questions come from `lib/quiz/mock.ts`. If you change them, update `ANSWERS` in `journey.mjs`.

## 3. The screens you changed

```sh
BASE=http://localhost:3211 SIGNED_OUT=1 node scripts/shots.mjs /tmp/otterbrain-shots phone,tablet,desktop light,dark learn=/learn me=/me
```

Swap in the routes you touched (`name=/path`, add `#full` for the whole page). It reports errors and sideways scrolling. Look at each picture: textbox focus styles, cut-off text and dark mode are where problems have shown up before.

If you added a new interaction, drive it: add a step to `journey.mjs`, or write a short Playwright script in a temp folder.

## 4. Only when the change touches accounts, saved progress, marking or AI

Demo mode doesn't cover these. The full journeys need Docker and `AI_API_KEY`, and they spend a little of the user's AI credit, so ask first unless they already agreed.

```sh
.claude/skills/verify/demo.sh stop && ./build.sh
node --env-file=.env.local scripts/e2e-local.mjs /tmp/kaki-e2e
./stop.sh
```

If you skip this step, say which parts were not checked.

## 5. Clean up

```sh
.claude/skills/verify/demo.sh stop
```
