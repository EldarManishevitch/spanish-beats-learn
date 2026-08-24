# Ritmo — Learn Spanish through music

A standalone rebuild of Ritmo, independent of both Base44 and Lovable/Supabase.
See `docs/ARCHITECTURE.md` for the full picture of what changed and why.

## Stack

- **Frontend** — Vite + React + TypeScript + Tailwind/shadcn (`src/`)
- **Database + auth + realtime** — [PocketBase](https://pocketbase.io) (`pocketbase/`)
- **Backend service** — Node/Express for AI calls, lyrics fetching, YouTube search (`server/`)

## Running it locally

You need three processes running:

### 1. PocketBase

Download the PocketBase binary for your platform from
[pocketbase.io/docs](https://pocketbase.io/docs/) and place it (or symlink it)
into `pocketbase/`, then:

```sh
cd pocketbase
./pocketbase migrate up        # applies pb_migrations/* — creates all 25 collections
./pocketbase superuser upsert admin@example.com <a-strong-password>
./pocketbase serve             # starts on :8090 by default
```

### 2. Backend service

```sh
cd server
cp .env.example .env           # fill in PB_ADMIN_EMAIL/PASSWORD + ANTHROPIC_API_KEY
npm install
npm run dev                    # starts on :8787
```

### 3. Frontend

```sh
cp .env.example .env           # defaults already point at :8090 / :8787
npm install
npm run dev                    # starts on :8080
```

## Tests

```sh
npm run test        # frontend (vitest)
npm run lint         # eslint
cd server && npm run build   # backend type-check
```

## What's not wired up yet

- **Google OAuth** needs a provider configured in the PocketBase admin UI
  (Settings → Auth providers) before `signInWithGoogle()` will work — email/
  password sign-in on `/auth` works out of the box with no configuration.
- **Stripe billing** isn't ported yet — the old app didn't have it live either;
  see `docs/ARCHITECTURE.md` for where it would plug in (a `server/src/routes/stripe.ts`
  alongside the existing routes, writing `user_progress.subscription_status`).
- Extra lyrics providers (Genius, Firecrawl, Whisper alignment) are documented
  extension points in `server/src/lib/lyricsProviders.ts` — the pipeline currently
  races lrclib.net + NetEase, both free/no-key.
