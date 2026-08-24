import { Router } from 'express';
import { requireAuth, type AuthedRequest } from '../lib/auth.js';
import { ensureAdminAuth } from '../lib/pocketbaseAdmin.js';

const router = Router();

function daysBetween(a: string, b: string) {
  const ms = new Date(b).getTime() - new Date(a).getTime();
  return Math.round(ms / 86400000);
}

// Deliberate product rule carried over from the prior build: streaks can
// only be earned by finishing a quiz, not by any other activity — so this
// only ever accepts one reason.
router.post('/touch', requireAuth, async (req: AuthedRequest, res) => {
  const { reason } = req.body ?? {};
  if (reason !== 'quiz_completed') return res.status(400).json({ error: 'streak can only be touched with reason "quiz_completed"' });

  const admin = await ensureAdminAuth();
  const userId = req.userId!;
  const today = new Date().toISOString().slice(0, 10);

  const list = await admin.collection('user_progress').getFullList({ filter: `user = "${userId}"` });
  const progress = list[0] ?? await admin.collection('user_progress').create({ user: userId, current_streak: 0, best_streak: 0 });

  const last = progress.last_activity_date as string | undefined;
  let current = progress.current_streak ?? 0;
  if (!last) {
    current = 1;
  } else {
    const diff = daysBetween(last, today);
    if (diff === 0) {
      return res.json({ current_streak: current, best_streak: progress.best_streak ?? current, unchanged: true });
    }
    current = diff === 1 ? current + 1 : 1;
  }
  const best = Math.max(progress.best_streak ?? 0, current);

  const updated = await admin.collection('user_progress').update(progress.id, {
    current_streak: current, best_streak: best, last_activity_date: today,
  });
  res.json({ current_streak: updated.current_streak, best_streak: updated.best_streak, unchanged: false });
});

export default router;
