import { Router } from 'express';
import { requireAuth, type AuthedRequest } from '../lib/auth.js';
import { ensureAdminAuth } from '../lib/pocketbaseAdmin.js';
import { callToolForced } from '../lib/llm.js';

const router = Router();

router.post('/', requireAuth, async (req: AuthedRequest, res) => {
  const admin = await ensureAdminAuth();
  const userId = req.userId!;
  const today = new Date().toISOString().slice(0, 10);
  const force = !!req.body?.force;

  if (!force) {
    try {
      const cached = await admin.collection('daily_phrase_sets').getFirstListItem(`user = "${userId}" && phrase_date = "${today}"`);
      return res.json({ phrases: cached.phrases });
    } catch { /* nothing cached yet */ }
  }

  const result = await callToolForced<{ phrases: Array<{ situation: string; spanish_text: string; pronunciation: string; english_translation: string }> }>({
    system: 'You write short, useful everyday Spanish phrases for a language learner, each tied to a concrete real-life situation.',
    prompt: 'Give me 5 varied everyday Spanish phrases with pronunciation guides and English translations.',
    toolName: 'deliver_phrases',
    toolDescription: 'Deliver the 5 daily phrases',
    inputSchema: {
      type: 'object',
      properties: {
        phrases: {
          type: 'array', minItems: 5, maxItems: 5,
          items: {
            type: 'object',
            properties: {
              situation: { type: 'string' }, spanish_text: { type: 'string' },
              pronunciation: { type: 'string' }, english_translation: { type: 'string' },
            },
            required: ['situation', 'spanish_text', 'pronunciation', 'english_translation'],
          },
        },
      },
      required: ['phrases'],
    },
  });

  try {
    const existing = await admin.collection('daily_phrase_sets').getFirstListItem(`user = "${userId}" && phrase_date = "${today}"`);
    await admin.collection('daily_phrase_sets').update(existing.id, { phrases: result.phrases });
  } catch {
    await admin.collection('daily_phrase_sets').create({ user: userId, phrase_date: today, phrases: result.phrases });
  }

  res.json(result);
});

export default router;
