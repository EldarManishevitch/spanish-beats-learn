import type { CefrLevel } from '@/data/types';

// Single source of truth for CEFR level names/descriptions — every other
// module (Catalog filters, Profile mastery ladder, XP thresholds, Curriculum
// page) derives from this instead of hardcoding its own copy.
const LEVEL_META: Record<CefrLevel, { name: string; desc: string }> = {
  A1: { name: 'Novice', desc: 'Introduce yourself, say what you like/want, describe origin and profession, talk about near-future plans.' },
  A2: { name: 'Amigo', desc: 'Describe past events, distinguish states from identity (ser vs. estar), compare things, handle everyday transactions.' },
  B1: { name: 'Duro', desc: 'Express wishes and doubt with the subjunctive, narrate with both past tenses, use conditionals, handle most travel situations.' },
  B2: { name: 'Experto', desc: 'Argue a position, understand metaphor and social commentary, use the subjunctive across purpose/time/concession, handle hypotheticals.' },
  C1: { name: 'Maestro', desc: 'Understand slang and dialect, use the full mood/tense system for effect, read literary texts, shift register fluidly.' },
  C2: { name: 'Leyenda', desc: 'Grasp idiom, wordplay, and cultural allusion; understand philosophical and literary register; produce nuanced, stylistically controlled language.' },
};

export const LEVEL_ORDER: CefrLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
export const levelMeta = (cefr?: CefrLevel | null) => LEVEL_META[cefr ?? 'A1'] ?? LEVEL_META.A1;

const XP_THRESHOLDS: Record<CefrLevel, number> = { A1: 0, A2: 200, B1: 500, B2: 1000, C1: 2000, C2: 3500 };

export const LEVELS = [...LEVEL_ORDER].reverse().map((cefr) => ({
  xp: XP_THRESHOLDS[cefr],
  cefr,
  title: levelMeta(cefr).name,
}));

export function levelForXp(xp: number) {
  return LEVELS.find((l) => xp >= l.xp) ?? LEVELS[LEVELS.length - 1];
}
