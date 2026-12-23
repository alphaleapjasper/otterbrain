# Host your own copy

Everything is included and nothing is locked. You pay only your own providers: Supabase, an AI service, and somewhere to run the app.

## 1. Database and sign-in

Create a [Supabase](https://supabase.com) project, or run Supabase yourself, then:

```bash
npx supabase link --project-ref <your-project>
npx supabase db push
```

In Supabase, under Authentication, set the site URL to your address and add `https://<your-address>/auth/callback` to the redirect URLs. Set up your own email sender there too, because the built-in one allows only a few emails an hour.

## 2. Settings

```bash
cp .env.example .env.local
```

Fill in the three Supabase values, `AI_API_KEY` and `NEXT_PUBLIC_SITE_URL`. `AI_MODEL` has to be able to read images. Leave the Stripe settings empty.

## 3. Run it

**Docker**

```bash
docker compose --env-file .env.local up --build -d      # http://localhost:3000
```

Put it behind HTTPS with a proxy such as Caddy or Nginx. `NEXT_PUBLIC_` values are fixed when the image is built, so rebuild after changing one. A Supabase at `127.0.0.1` can't be reached from inside the container; use an address both the container and browsers can open.

**Node 24**

```bash
npm ci && npm run build && npm start
```

**Vercel:** import your fork and add the same settings.

## 4. Fill the question bank (optional)

A topic's first set takes about 15 seconds to write. To do that ahead of time, set `CRON_SECRET` and run the command under "Question bank" in the [README](../README.md).

## Updating

```bash
git pull && npx supabase db push
```

Then rebuild. Read new files in `supabase/migrations` first, and back up your database.

## Your responsibilities

- **Privacy.** You hold children's data, so check the law where you are and edit `/privacy` to match what you do.
- **Papers.** Add only papers you have permission to use.
- **Source.** The AGPL asks you to offer the source of the version you run to the people who use it. If you change the code, set `NEXT_PUBLIC_SOURCE_URL` to your fork; the home page links to it.
- **Name.** Changed copies offered to the public need their own name. It is set in `lib/brand.ts`.
