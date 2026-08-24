import { Router } from 'express';
import { requireAuth } from '../lib/auth.js';
import { ensureAdminAuth } from '../lib/pocketbaseAdmin.js';
import { callToolForced } from '../lib/llm.js';

const router = Router();

router.post('/', requireAuth, async (req, res) => {
  const word = String(req.body?.word ?? '').trim().toLowerCase();
  if (!word) return res.status(400).json({ error: 'word is required' });

  const admin = await ensureAdminAuth();

  // Tier 1: slang dictionary.
  try {
    const slang = await admin.collection('slang_dictionary').getFirstListItem(`term = "${word}"`);
    return res.json({ translation: slang.contextual_meaning, pronunciation_hint: undefined, is_slang: true });
  } catch { /* not slang */ }

  // Tier 2: translation cache.
  try {
    const cached = await admin.collection('translations_cache').getFirstListItem(`word = "${word}"`);
    return res.json({ translation: cached.translation, pronunciation_hint: cached.pronunciation_hint, is_slang: false });
  } catch { /* cache miss */ }

  // Tier 3: LLM fallback, then cache it.
  const result = await callToolForced<{ translation: string; pronunciation_hint: string }>({
    system: 'You translate single Spanish words or short phrases to natural English for a language-learning app. Keep it short.',
    prompt: `Translate this Spanish word/phrase to English and give a simple phonetic pronunciation hint: "${word}"`,
    toolName: 'translate',
    toolDescription: 'Return the English translation and a pronunciation hint',
    inputSchema: {
      type: 'object',
      properties: { translation: { type: 'string' }, pronunciation_hint: { type: 'string' } },
      required: ['translation', 'pronunciation_hint'],
    },
  });

  await admin.collection('translations_cache').create({ word, ...result }).catch(() => {}); // best-effort cache write
  res.json({ ...result, is_slang: false });
});

export default router;
