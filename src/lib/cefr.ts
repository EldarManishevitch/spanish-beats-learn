import type { CefrLevel, Difficulty } from '@/data/types';

export const CEFR_LEVELS: CefrLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

export const DIFFICULTY_TO_CEFR: Record<Difficulty, CefrLevel> = {
  beginner: 'A1',
  intermediate: 'B1',
  advanced: 'C1',
};

/** Prefer the real cefr_level field; only fall back to guessing from the coarse difficulty enum. */
export function songCefrLevel(song: { cefr_level?: CefrLevel; difficulty?: Difficulty }): CefrLevel {
  return song.cefr_level ?? DIFFICULTY_TO_CEFR[song.difficulty ?? 'beginner'];
}
