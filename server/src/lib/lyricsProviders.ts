export interface SyncedLine { start_seconds: number; text: string }

/** Parses `[mm:ss.xx]text` LRC lines into {start_seconds, text} pairs. */
export function parseLrc(lrc: string): SyncedLine[] {
  const lines: SyncedLine[] = [];
  for (const raw of lrc.split('\n')) {
    const m = raw.match(/^\[(\d{2}):(\d{2}(?:\.\d{1,3})?)\](.*)$/);
    if (!m) continue;
    const text = m[3].trim();
    if (!text) continue;
    lines.push({ start_seconds: Number(m[1]) * 60 + Number(m[2]), text });
  }
  return lines;
}

/** lrclib.net — free, no API key, has synced (LRC) lyrics for a large catalog. */
export async function fetchLrclib(track: string, artist: string): Promise<SyncedLine[] | null> {
  const url = `https://lrclib.net/api/search?track_name=${encodeURIComponent(track)}&artist_name=${encodeURIComponent(artist)}`;
  const r = await fetch(url, { headers: { 'user-agent': 'ritmo/1.0' } });
  if (!r.ok) return null;
  const results = await r.json() as Array<{ syncedLyrics?: string; plainLyrics?: string }>;
  const hit = results.find((x) => x.syncedLyrics) ?? results.find((x) => x.plainLyrics);
  if (!hit) return null;
  if (hit.syncedLyrics) return parseLrc(hit.syncedLyrics);
  return hit.plainLyrics!.split('\n').filter(Boolean).map((text, i) => ({ start_seconds: i * 3, text }));
}

/** NetEase Cloud Music — free, no API key, spoofed referer required. Fallback when lrclib has nothing. */
export async function fetchNetease(track: string, artist: string): Promise<SyncedLine[] | null> {
  const searchUrl = `https://music.163.com/api/search/get/web?s=${encodeURIComponent(`${track} ${artist}`)}&type=1&offset=0&limit=3`;
  const headers = { referer: 'https://music.163.com/', 'user-agent': 'Mozilla/5.0' };
  const sr = await fetch(searchUrl, { headers });
  if (!sr.ok) return null;
  const sJson = await sr.json() as { result?: { songs?: Array<{ id: number }> } };
  const id = sJson.result?.songs?.[0]?.id;
  if (!id) return null;

  const lyricUrl = `https://music.163.com/api/song/lyric?id=${id}&lv=1&kv=1&tv=-1`;
  const lr = await fetch(lyricUrl, { headers });
  if (!lr.ok) return null;
  const lJson = await lr.json() as { lrc?: { lyric?: string } };
  if (!lJson.lrc?.lyric) return null;
  return parseLrc(lJson.lrc.lyric);
}

/** Races every available free provider, takes the first usable result. Extension point: add Genius/Firecrawl/Whisper here behind their own API keys. */
export async function raceLyricsProviders(track: string, artist: string): Promise<SyncedLine[] | null> {
  const settled = await Promise.allSettled([fetchLrclib(track, artist), fetchNetease(track, artist)]);
  for (const s of settled) {
    if (s.status === 'fulfilled' && s.value && s.value.length > 0) return s.value;
  }
  return null;
}
