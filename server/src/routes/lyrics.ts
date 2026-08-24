import { Router } from 'express';
import { requireAuth, type AuthedRequest } from '../lib/auth.js';
import { ensureAdminAuth } from '../lib/pocketbaseAdmin.js';
import { raceLyricsProviders, type SyncedLine } from '../lib/lyricsProviders.js';
import { callToolForced } from '../lib/llm.js';

const router = Router();
const YOUTUBE_ID_RE = /^[A-Za-z0-9_-]{11}$/;

async function translateBatch(lines: string[]): Promise<Array<{ english: string; pronunciation: string }>> {
  const result = await callToolForced<{ lines: Array<{ english: string; pronunciation: string }> }>({
    system: 'You translate Spanish song lyrics to natural English, line by line, and give an English-letter phonetic pronunciation guide (hyphenated by syllable, CAPS on the stressed syllable) for each line. Preserve the line count exactly.',
    prompt: `Translate these ${lines.length} Spanish lyric lines, in order:\n${lines.map((l, i) => `${i + 1}. ${l}`).join('\n')}`,
    toolName: 'save_song',
    toolDescription: 'Save the translated + pronounced lines, one per input line, same order',
    inputSchema: {
      type: 'object',
      properties: {
        lines: {
          type: 'array',
          items: { type: 'object', properties: { english: { type: 'string' }, pronunciation: { type: 'string' } }, required: ['english', 'pronunciation'] },
        },
      },
      required: ['lines'],
    },
  });
  return result.lines;
}

function endSecondsFor(line: SyncedLine, next: SyncedLine | undefined) {
  const estimate = Math.min(7, Math.max(1.8, line.text.split(/\s+/).length * 0.45 + 0.8));
  if (!next) return line.start_seconds + estimate;
  return Math.min(line.start_seconds + estimate, next.start_seconds);
}

async function runPipeline(admin: Awaited<ReturnType<typeof ensureAdminAuth>>, songId: string, title: string, artist: string) {
  try {
    await admin.collection('songs').update(songId, { sync_status: 'fetching_lyrics' });
    const synced = await raceLyricsProviders(title, artist);
    if (!synced || !synced.length) {
      await admin.collection('songs').update(songId, { sync_status: 'failed', retry_count: 1 });
      return;
    }

    // Clear any lines from a previous attempt (retry/resync) before
    // rewriting — otherwise a retry duplicates every line.
    const stale = await admin.collection('lyric_lines').getFullList({ filter: `song_id = "${songId}"`, fields: 'id' });
    await Promise.all(stale.map((row) => admin.collection('lyric_lines').delete(row.id)));

    // Phase 1: write Spanish-only lines immediately so subscribers (via
    // PocketBase realtime on lyric_lines) see them appear right away.
    await admin.collection('songs').update(songId, { sync_status: 'translating' });
    const created = await Promise.all(synced.map((line, i) =>
      admin.collection('lyric_lines').create({
        song_id: songId,
        line_index: i,
        spanish_text: line.text,
        start_seconds: line.start_seconds,
        end_seconds: endSecondsFor(line, synced[i + 1]),
        is_chorus: false,
      })));

    // Phase 2: translate in one batched call, then fill each row in.
    const translations = await translateBatch(synced.map((l) => l.text)).catch(() => null);
    if (translations) {
      await Promise.all(created.map((row, i) => translations[i]
        ? admin.collection('lyric_lines').update(row.id, { english_translation: translations[i].english, pronunciation: translations[i].pronunciation })
        : Promise.resolve()));
    }

    await admin.collection('songs').update(songId, { sync_status: 'ready_synced', is_synced: true });
  } catch {
    await admin.collection('songs').update(songId, { sync_status: 'failed' }).catch(() => {});
  }
}

router.post('/generate', requireAuth, async (req: AuthedRequest, res) => {
  const { youtubeId, title, channel } = req.body ?? {};
  if (!YOUTUBE_ID_RE.test(String(youtubeId ?? ''))) return res.status(400).json({ error: 'invalid youtubeId' });

  const admin = await ensureAdminAuth();

  try {
    const existing = await admin.collection('songs').getFirstListItem(`youtube_id = "${youtubeId}"`);
    return res.json({ songId: existing.id, existed: true });
  } catch { /* no existing song */ }

  const cleanTitle = String(title ?? '').slice(0, 300).trim() || 'Unknown title';
  const artist = String(channel ?? '').slice(0, 200).trim().replace(/\s*-\s*topic$/i, '') || 'Unknown artist';

  const song = await admin.collection('songs').create({
    title: cleanTitle,
    artist,
    youtube_id: youtubeId,
    album_art_url: `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`,
    genre: 'pop latino',
    difficulty: 'intermediate',
    sync_status: 'pending',
    is_catalog_default: false,
  });

  // Fire-and-forget: this is a long-running Node process (unlike the
  // request-scoped serverless functions the old pipeline ran under), so
  // the event loop keeps this promise alive after the response is sent.
  void runPipeline(admin, song.id, cleanTitle, artist);

  res.json({ songId: song.id, pending: true });
});

router.post('/resync', requireAuth, async (req: AuthedRequest, res) => {
  const { songId } = req.body ?? {};
  const admin = await ensureAdminAuth();
  const song = await admin.collection('songs').getOne(songId);
  // Unlike /generate, this is a user-initiated action expecting an
  // immediate result (a toast, a refreshed line list) — awaited, not
  // fire-and-forget.
  await runPipeline(admin, song.id, song.title, song.artist);
  const updated = await admin.collection('songs').getOne(songId);
  res.json({ success: updated.sync_status === 'ready_synced', syncStatus: updated.sync_status });
});

export default router;
