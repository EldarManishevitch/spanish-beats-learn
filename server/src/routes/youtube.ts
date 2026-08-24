import { Router } from 'express';
import { requireAuth } from '../lib/auth.js';

const router = Router();

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const BLOCKLIST = /(award|full album|mix\b|top \d+|1 hour|tribute)/i;

function cleanTitle(raw: string) {
  return raw
    .replace(/\(?\[?official (music )?(audio|video|lyric video)\)?\]?/gi, '')
    .replace(/\s*-\s*topic\s*$/i, '')
    .replace(/[\u{1F300}-\u{1FAFF}]/gu, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function extractVideos(html: string) {
  const results: Array<{ videoId: string; title: string; channel: string }> = [];
  const dataMatch = html.match(/var ytInitialData\s*=\s*(\{.+?\});/s) ?? html.match(/ytInitialData"\]\s*=\s*(\{.+?\});/s);
  if (dataMatch) {
    try {
      const json = JSON.parse(dataMatch[1]);
      const walk = (node: unknown) => {
        if (!node || typeof node !== 'object') return;
        const obj = node as Record<string, unknown>;
        if (obj.videoRenderer) {
          const vr = obj.videoRenderer as any;
          const title = vr?.title?.runs?.[0]?.text;
          const channel = vr?.ownerText?.runs?.[0]?.text ?? vr?.longBylineText?.runs?.[0]?.text;
          if (vr?.videoId && title) results.push({ videoId: vr.videoId, title, channel: channel ?? '' });
        }
        for (const v of Object.values(obj)) {
          if (Array.isArray(v)) v.forEach(walk);
          else if (typeof v === 'object') walk(v);
        }
      };
      walk(json);
    } catch { /* fall through to regex */ }
  }
  if (!results.length) {
    const re = /"videoId":"([\w-]{11})"/g;
    let m: RegExpExecArray | null;
    const seen = new Set<string>();
    while ((m = re.exec(html)) && results.length < 20) {
      if (!seen.has(m[1])) { seen.add(m[1]); results.push({ videoId: m[1], title: '', channel: '' }); }
    }
  }
  return results;
}

async function search(query: string) {
  const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}&sp=EgIQAQ%253D%253D`;
  const r = await fetch(url, {
    headers: { 'user-agent': UA, cookie: 'CONSENT=YES+cb.20240101-00-p0.en+FX+000' },
  });
  if (!r.ok) return [];
  return extractVideos(await r.text());
}

router.get('/search', requireAuth, async (req, res) => {
  const q = String(req.query.q ?? '').trim();
  if (!q) return res.status(400).json({ error: 'q is required' });

  try {
    let raw = await search(`${q} official audio`);
    if (!raw.length) raw = await search(q);

    const cleaned = raw
      .filter((v) => !/official video/i.test(v.title))
      .map((v) => ({ videoId: v.videoId, title: cleanTitle(v.title), channel: cleanTitle(v.channel) }));

    const blocked = cleaned.filter((v) => BLOCKLIST.test(v.title));
    const ok = cleaned.filter((v) => !BLOCKLIST.test(v.title));
    res.json({ results: [...ok, ...blocked].slice(0, 10), fallback: false });
  } catch {
    res.json({ results: [], fallback: true, error: 'YOUTUBE_SERVICE_UNAVAILABLE' });
  }
});

export default router;
