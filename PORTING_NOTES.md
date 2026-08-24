# Porting cheatsheet: Supabase/Lovable → PocketBase/server

This app is being rebuilt off Base44/Lovable onto a standalone stack:
PocketBase (DB + auth + realtime, schema in `pocketbase/pb_migrations/`) +
a small Node/Express service in `server/` for AI calls, lyrics fetching,
YouTube search. Original Supabase-era source files are still present in
`src/` for reference during the port — replace their guts in place, don't
create parallel `*V2.tsx` files.

## Auth
- `import { useAuth } from '@/contexts/AuthContext'` → `{ user, loading, signInWithGoogle, signInWithPassword, signUpWithPassword, signOut }`.
- `user` shape: `{ id, email, display_name?, role }`. No more `session`.
- Old `lovable.auth.signInWithOAuth('google', ...)` → `signInWithGoogle()`.
- `ProtectedRoute` already ported (`src/components/ProtectedRoute.tsx`) — no change needed at call sites.

## Data access — NEVER call `pb.collection(...)` from a page/component
Import repos from `@/data/repositories` (e.g. `songsRepo`, `savedWordsRepo`,
`practiceFlagsRepo`, `searchHistoryRepo`, `slangDictionaryRepo`,
`dailyPhrasesRepo`, `dailyPhraseSetsRepo`, `curriculumTracksRepo`,
`grammarClozeRepo`, `translationsCacheRepo`). Each has `.list(opts)`,
`.getOne(id)`, `.create(data)`, `.update(id, patch)`, `.remove(id)` from the
generic factory (`src/data/repositories/base.ts`), plus specialized methods
where noted in `src/data/repositories/index.ts`.

For React components prefer the hook layer once it exists for a collection
— `src/data/hooks/makeHooks.ts` is the generic factory; add a
`src/data/hooks/use<Collection>.ts` file the same way `useGrammarCloze.js`
was done in the Base44 build if a page needs one that doesn't exist yet.
Plain `useEffect` + repo call is fine for anything not worth a hook.

Relation fields in PocketBase are **field names**, not `_id` suffixed:
`saved_words.source_song` (not `source_song_id`), `search_history.song_id`
(kept as-is, matches Base44 naming), `lyric_lines.song_id`. Check
`src/data/types.ts` for the exact field name per collection before guessing.

## Field name mapping (old Supabase column → new PocketBase field)
- `profiles.total_xp` → `user_progress.xp`
- `profiles.cefr_level` → `user_progress.cefr_level`
- `profiles.current_streak` / `longest_streak` → `user_progress.current_streak` / `best_streak`
- `profiles.last_practice_date` → `user_progress.last_activity_date`
- `profiles.mastered_count` → **not stored** — count `saved_words` where `knowledge_level = "mastered"` on demand (server does this in `/api/cefr/recompute`; don't duplicate a counter client-side)
- `profiles.fav_genres` / `learning_goal` / `onboarding_completed` / `notifications_enabled` / `notifications_time` / `unlocked_conversations` → same names on `user_progress`
- `saved_vocab.word/hebrew/is_slang/source_song_id` → `saved_words.word/english_meaning/is_slang/source_song`
- `user_vocab_stats.fail_count` → `practice_flags.miss_count` (by `word`, not a separate stats table)
- `user_vocab_stats.is_mastered` → `saved_words.knowledge_level === 'mastered'` (also mirrored on `saved_words.mastered` bool)
- `quiz_attempts` → `song_completions` (closest analogue; per-attempt history isn't preserved 1:1)
- `user_search_history` → `search_history` (same shape)
- `daily_phrases_cache` (Conversations page, per-user AI-generated) → `daily_phrase_sets` — **different** from `daily_phrases` (global editorial phrase-of-the-day, Base44-native, admin-only)
- `translations_cache.hebrew` → `translations_cache.translation`

## Server API (server/src/routes/*, base URL `VITE_API_URL`, default `http://127.0.0.1:8787`)
Call via `import { api } from '@/lib/api'` — attaches the PocketBase auth
token automatically. Replaces `supabase.functions.invoke(...)`:
- `record-vocab` → `api('/api/vocab/record', { body: { action, word, songId?, flagId? } })` — actions: `quiz_attempt` `{isCorrect}`, `track_reveal`, `review_correct` `{flagId}`, `review_wrong` `{flagId}`, `mark_mastered` `{wordId}`
- `add-xp` → handled inside `useProgress().addXp(eventType, refId?)`, don't call the endpoint directly from pages
- `touch-streak` → `touchStreak('quiz_completed')` from `@/lib/streak`
- `recompute-cefr` → `useProgress().recompute()`
- `translate-word` → `api('/api/translate', { body: { word } })`
- `generate-roleplay` → `api('/api/roleplay/generate', { body: { scenarioHint? } })`
- `generate-daily-phrases` → `api('/api/daily-phrases', { body: { force? } })`
- `youtube-search` → `api('/api/youtube/search?q=...', { method: 'GET' })`
- `generate-lyrics` → `api('/api/lyrics/generate', { body: { youtubeId, title, channel } })` → `{songId, pending}`
- `resync-lyrics` → `api('/api/lyrics/resync', { body: { songId } })`

## Realtime (replaces the Supabase `postgres_changes` subscription in SongPage)
PocketBase has native realtime built into the JS SDK — no separate channel
setup needed:
```ts
import { pb } from '@/integrations/pocketbase/client';
const unsub = await pb.collection('lyric_lines').subscribe('*', (e) => { ... }, { filter: `song_id = "${songId}"` });
// later: unsub();
```
Same pattern for `songs` (subscribe to the one record id directly:
`pb.collection('songs').subscribe(songId, cb)`).

## Things to delete once nothing references them anymore
`src/integrations/lovable/`, `src/integrations/supabase/`, `.lovable/`,
`supabase/` (the whole directory — migrations + edge functions, now fully
ported into `pocketbase/` + `server/`), `.env` (replace with `.env.example`
listing `VITE_POCKETBASE_URL` and `VITE_API_URL`), `@supabase/supabase-js`
and `@lovable.dev/cloud-auth-js` and `lovable-tagger` from `package.json`
(already done). **Don't delete these until every page/component that used
them has been ported** — grep for `supabase` and `lovable` (case-insensitive)
across `src/` before removing the directories, so nothing is left importing
a path that no longer exists.
