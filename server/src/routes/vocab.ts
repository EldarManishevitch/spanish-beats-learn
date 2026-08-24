import { Router } from 'express';
import { requireAuth, type AuthedRequest } from '../lib/auth.js';
import { ensureAdminAuth } from '../lib/pocketbaseAdmin.js';

const router = Router();
const WORD_RE = /^[\p{L}\p{M}\-' ]{1,60}$/u;
const MASTERY_THRESHOLD = 21; // distinct correct-answer dates

async function findSavedWord(admin: any, userId: string, word: string) {
  try {
    return await admin.collection('saved_words').getFirstListItem(`user = "${userId}" && word = "${word}"`);
  } catch {
    return null;
  }
}

async function findFlag(admin: any, userId: string, word: string) {
  try {
    return await admin.collection('practice_flags').getFirstListItem(`user = "${userId}" && word = "${word}"`);
  } catch {
    return null;
  }
}

async function markCorrect(admin: any, userId: string, word: string) {
  const saved = await findSavedWord(admin, userId, word);
  if (!saved) return null;
  const today = new Date().toISOString().slice(0, 10);
  const dates = new Set<string>(saved.success_dates ?? []);
  dates.add(today);
  const knowledge_level = dates.size >= MASTERY_THRESHOLD ? 'mastered' : 'known';
  return admin.collection('saved_words').update(saved.id, {
    success_dates: Array.from(dates), knowledge_level, mastered: knowledge_level === 'mastered',
  });
}

async function markMiss(admin: any, userId: string, word: string, songId?: string) {
  const flag = await findFlag(admin, userId, word);
  if (flag) return admin.collection('practice_flags').update(flag.id, { miss_count: (flag.miss_count ?? 0) + 1 });
  return admin.collection('practice_flags').create({ user: userId, word, miss_count: 1, song_id: songId });
}

router.post('/record', requireAuth, async (req: AuthedRequest, res) => {
  const { action, word, songId, flagId } = req.body ?? {};
  const admin = await ensureAdminAuth();
  const userId = req.userId!;

  if (word !== undefined && !WORD_RE.test(word)) return res.status(400).json({ error: 'invalid word' });

  switch (action) {
    case 'quiz_attempt': {
      const { isCorrect } = req.body ?? {};
      const updated = isCorrect ? await markCorrect(admin, userId, word) : (await markMiss(admin, userId, word, songId), null);
      return res.json({ ok: true, word: updated, justMastered: updated?.knowledge_level === 'mastered' });
    }
    case 'track_reveal': {
      await markMiss(admin, userId, word, songId);
      return res.json({ ok: true });
    }
    case 'review_correct': {
      const flag = await admin.collection('practice_flags').getOne(flagId);
      if (flag.user !== userId) return res.status(403).json({ error: 'not your flag' });
      await admin.collection('practice_flags').update(flagId, { miss_count: Math.max(0, (flag.miss_count ?? 0) - 1) });
      const updated = await markCorrect(admin, userId, flag.word);
      return res.json({ ok: true, word: updated });
    }
    case 'review_wrong': {
      const flag = await admin.collection('practice_flags').getOne(flagId);
      if (flag.user !== userId) return res.status(403).json({ error: 'not your flag' });
      await admin.collection('practice_flags').update(flagId, { miss_count: (flag.miss_count ?? 0) + 1 });
      return res.json({ ok: true });
    }
    case 'mark_mastered': {
      const saved = await admin.collection('saved_words').getOne(req.body?.wordId);
      if (saved.user !== userId) return res.status(403).json({ error: 'not your word' });
      const flag = await findFlag(admin, userId, saved.word);
      if (!flag) return res.status(400).json({ error: 'word was never missed — nothing to mark mastered' });
      const updated = await admin.collection('saved_words').update(saved.id, { knowledge_level: 'mastered', mastered: true });
      return res.json({ ok: true, word: updated });
    }
    default:
      return res.status(400).json({ error: 'unknown action' });
  }
});

export default router;
