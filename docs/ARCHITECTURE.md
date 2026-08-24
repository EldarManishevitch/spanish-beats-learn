# Architecture — standalone Ritmo rebuild

This app was rebuilt from two prior implementations that were never
connected to each other:

1. **The Lovable/Supabase build** (this repo's original content) — a real,
   working app with 17 pages, a Postgres schema (41 migrations), and 10 Deno
   edge functions, including a genuinely sophisticated multi-provider lyrics
   pipeline (Genius + lrclib + NetEase + Megalobiz + Syair + Firecrawl,
   racing for the fastest usable result, with a Whisper-alignment fallback).
2. **The Base44 "Ritmo" app** — built out over this same session, with a
   distinctive feature the Lovable build never had: a full CEFR A1–C2
   curriculum (`spanish-song-curriculum.md` + `spanish-song-learning-path.md`)
   — grammar syllabi, an 8-week module plan per level, interactive grammar
   cloze practice, and week-by-week anchor songs.

Neither ran on infrastructure this repo could keep using standalone (Base44's
entity system and AI gateway are only reachable through Base44 itself;
Lovable's auth is a proprietary wrapper, `@lovable.dev/cloud-auth-js`, around
Supabase). This rebuild takes the Lovable frontend as its base — it's the
larger, more complete UI — rewires its data layer onto
[PocketBase](https://pocketbase.io) per the plan proposed earlier this
session, and ports in the Base44 curriculum system as new pages/components.

## Layering

```
src/pages, src/components        (UI — never talks to the DB directly)
        │
src/data/repositories/*          (the ONLY layer that calls pb.collection(...))
        │
PocketBase                       (collections + auth + realtime)
        │
server/ (Node/Express)           (AI calls, lyrics fetching, YouTube search —
                                   things a browser shouldn't do directly:
                                   hold API keys, scrape, race providers)
```

`src/data/repositories/base.ts` is a generic `makeRepo<T>(collectionName)`
factory — one implementation instead of ~20 hand-written near-duplicate repo
files. `src/data/hooks/makeHooks.ts` does the same for React Query hooks.
Collection-specific repos in `src/data/repositories/index.ts` are thin
wrappers adding only genuinely specialized queries (`songsRepo.byLevel`,
`curriculumTracksRepo`, etc.) — see `PORTING_NOTES.md` for field-by-field
mapping from the old Supabase schema.

## Why PocketBase

- A single Go binary + SQLite — no separate hosting story, you own the data
  file directly.
- Real REST API with actual delete/update primitives (Base44's entity system
  has no delete API reachable outside its own AI builder, which was a
  concrete operational pain point earlier in this session).
- Built-in realtime subscriptions — replaces the Supabase `postgres_changes`
  channel `SongPage.tsx` used to stream in lyric lines as the background
  pipeline writes them; now it's `pb.collection('lyric_lines').subscribe(...)`,
  no separate channel setup.
- API rules are plain filter expressions, not a bespoke RLS JSON dialect.

## Why a separate `server/` service

Three things a browser shouldn't do directly: hold the `ANTHROPIC_API_KEY`,
scrape YouTube/NetEase/lrclib without CORS fights, and run the lyrics
pipeline's provider race as a genuinely long-lived background job (Node's
event loop keeps a fire-and-forget `runPipeline()` promise alive after the
HTTP response returns — no separate job queue needed at this scale). PocketBase
hooks (JSVM) are the wrong tool for this: no native `fetch` timeout control,
harder to reason about multi-provider `Promise.allSettled` races.

## What's genuinely new vs. what's ported

**Ported from Lovable/Supabase** (data layer swapped, UI/logic preserved):
Dashboard (recommended-shelf seeded-shuffle algorithm, YouTube auto-heal),
SongPage + SectionedSongPlayer (realtime lyric streaming, resync), ChorusQuiz,
TranslateWord, Vocab, ReviewRoom (spaced repetition), Roleplay, Conversations,
Settings, Auth (+ email/password added since Google OAuth needs a PocketBase
provider configured), SongSearch/SongPending (search → generate → pending →
song flow), OnboardingWizard, 5 static SEO guide pages.

**Ported from Base44** (rebuilt in TS against the new data layer):
Curriculum page (methodology, program principles, 6 level cards), Catalog,
Profile, and the full curriculum component set — `LevelSyllabus`,
`WeeklyPlan`, `GrammarPracticeSet` + `ClozeSentence`, `CollapsibleSection`
(shared shell, extracted so `ProgramPrinciples` doesn't duplicate it).

**New in `server/`**: every AI call and external fetch that used to be a
Supabase edge function — `server/src/routes/*.ts`, one file per concern,
`server/src/lib/llm.ts` as the one place that calls Anthropic,
`server/src/lib/lyricsProviders.ts` for the lrclib/NetEase race.

## Known gaps (see README.md "What's not wired up yet")

Google OAuth needs configuring in the PocketBase admin UI. Stripe billing
was never live in either prior build and isn't ported. Genius/Firecrawl/
Whisper as extra lyrics providers are documented extension points, not
implemented — the free lrclib+NetEase race covers most mainstream Latin
music but will miss more obscure tracks the old Firecrawl-web-search
fallback would have caught.
