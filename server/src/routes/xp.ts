import { Router } from 'express';
import { requireAuth, type AuthedRequest } from '../lib/auth.js';
import { ensureAdminAuth } from '../lib/pocketbaseAdmin.js';

const router = Router();

// Server-owned XP amounts — clients only ever declare which event fired,
// never how much it's worth. Ported from the old add-xp edge function.
const XP_AMOUNTS: Record<string, number> = {
  quiz_correct: 5,
  word_mastered: 25,
  roleplay_completed: 50,
  section_completed: 10,
};

async function validateRef(admin: Awaited<ReturnType<typeof ensureAdminAuth>>, userId: string, eventType: string, refId: string) {
  if (eventType === 'roleplay_completed') {
    const today = new Date().toISOString().slice(0, 10);
    return refId === today;
  }
  if (eventType === 'quiz_correct' || eventType === 'section_completed') {
    const uuidLike = refId.split(':')[0];
    try {
      await admin.collection('songs').getOne(uuidLike);
      return true;
    } catch {
      return false;
    }
  }
  if (eventType === 'word_mastered') {
    try {
      const word = await admin.collection('saved_words').getFirstListItem(`user = "${userId}" && word = "${refId}" && knowledge_level = "mastered"`);
      return !!word;
    } catch {
      return false;
    }
  }
  return false;
}

router.post('/add', requireAuth, async (req: AuthedRequest, res) => {
  const { eventType, refId } = req.body ?? {};
  if (!eventType || !XP_AMOUNTS[eventType] || !refId) {
    return res.status(400).json({ error: 'eventType and refId are required; eventType must be a known event' });
  }

  const admin = await ensureAdminAuth();
  const userId = req.userId!;

  const valid = await validateRef(admin, userId, eventType, String(refId));
  if (!valid) return res.status(400).json({ error: 'refId failed validation for this eventType' });

  const amount = XP_AMOUNTS[eventType];
  try {
    await admin.collection('xp_ledger').create({ user: userId, event_type: eventType, ref_id: refId, amount });
  } catch (err: any) {
    if (err?.status === 400 && String(err?.message ?? '').toLowerCase().includes('valid')) {
      // Likely the unique (user, event_type, ref_id) index — already awarded.
      return res.json({ awarded: 0, duplicate: true });
    }
    throw err;
  }

  const progressList = await admin.collection('user_progress').getFullList({ filter: `user = "${userId}"` });
  const progress = progressList[0] ?? await admin.collection('user_progress').create({ user: userId, xp: 0 });
  const updated = await admin.collection('user_progress').update(progress.id, { xp: (progress.xp ?? 0) + amount });

  res.json({ awarded: amount, duplicate: false, xp: updated.xp });
});

export default router;
