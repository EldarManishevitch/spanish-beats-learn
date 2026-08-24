import { Router } from 'express';
import { requireAuth, type AuthedRequest } from '../lib/auth.js';
import { ensureAdminAuth } from '../lib/pocketbaseAdmin.js';

const router = Router();

// Tier purely from mastered-word count — not quiz accuracy, which a client
// could forge. Mirrors the old recompute_cefr() Postgres function, extended
// from its A1/A2/B1-only range to the full A1-C2 ladder now that the
// curriculum covers it.
const THRESHOLDS: Array<{ level: string; min: number }> = [
  { level: 'C2', min: 350 }, { level: 'C1', min: 200 }, { level: 'B2', min: 100 },
  { level: 'B1', min: 50 }, { level: 'A2', min: 20 }, { level: 'A1', min: 0 },
];

router.post('/recompute', requireAuth, async (req: AuthedRequest, res) => {
  const admin = await ensureAdminAuth();
  const userId = req.userId!;

  const masteredCount = (await admin.collection('saved_words').getFullList({
    filter: `user = "${userId}" && knowledge_level = "mastered"`,
    fields: 'id',
  })).length;

  const tier = THRESHOLDS.find((t) => masteredCount >= t.min)!.level;
  const unlockedConversations = masteredCount >= 50;

  const list = await admin.collection('user_progress').getFullList({ filter: `user = "${userId}"` });
  const progress = list[0] ?? await admin.collection('user_progress').create({ user: userId, cefr_level: 'A1' });

  const tierChanged = progress.cefr_level !== tier;
  const unlockChanged = !!progress.unlocked_conversations !== unlockedConversations;

  const updated = await admin.collection('user_progress').update(progress.id, {
    cefr_level: tier,
    unlocked_conversations: unlockedConversations || !!progress.unlocked_conversations,
  });

  res.json({
    mastered_count: masteredCount,
    cefr_level: updated.cefr_level,
    unlocked_conversations: updated.unlocked_conversations,
    tier_changed: tierChanged,
    unlock_changed: unlockChanged,
  });
});

export default router;
