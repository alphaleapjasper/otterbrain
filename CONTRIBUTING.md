# Contributing

Teachers, parents and developers are all welcome. You don't need to code: reporting a wrong answer or an unclear explanation helps a lot.

## Set up

```bash
npm install && npm run dev     # demo mode on :3000, no accounts or keys needed
./build.sh                     # the full app on :3210; needs Docker, plus an AI key in .env.local
```

## Make a change

1. For anything large, open an issue first so we can agree on the approach.
2. Branch from `master`. Add a test when you change behaviour in `lib/` or `app/api/`.
3. Run `npm run build && npm run typecheck && npm run lint && npm test`.
4. Open a pull request. For a screen, include phone and desktop screenshots, day and night.

The [README](README.md#how-it-fits-together) shows where things live. Database changes go in a new file in `supabase/migrations`; never edit one that has been released.

## What we hold to

- **A hint before the answer.** Answer keys stay on the server until a student has answered.
- **Children first.** No ads, no tracking, no asking for a child's name or school, and nothing that pushes a child to pay.
- **Original content only.** Never add real school papers, PSLE papers, or questions copied from books, including in issues and screenshots.
- **The self-hosted copy is the whole app.** Payment settings change limits on a hosted copy. They don't lock features away from people who run their own.

## Licence

By contributing, you agree that your work is shared under the project's [AGPL-3.0 licence](LICENSE), and that it is yours to share.

Be kind and patient with each other. Maintainers may remove comments or people who aren't.
