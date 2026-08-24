import type { Song } from '@/data/types';

export const READY_STATUSES = ['ready', 'ready_synced', 'ready_unsynced', 'static'];

export function isSongReady(song: Pick<Song, 'sync_status'>): boolean {
  return READY_STATUSES.includes(song.sync_status ?? '');
}

const GENRE_LABELS: Record<string, string> = {
  reggaeton: 'Reggaetón', bachata: 'Bachata', 'pop latino': 'Pop Latino',
  'trap latino': 'Trap Latino', merengue: 'Merengue', salsa: 'Salsa', 'rock latino': 'Rock Latino',
};
export const genreLabel = (genre?: string) => GENRE_LABELS[genre ?? ''] ?? genre ?? '';

const GENRE_COLORS: Record<string, { solid: string }> = {
  reggaeton: { solid: 'bg-orange-500' }, bachata: { solid: 'bg-pink-500' },
  'pop latino': { solid: 'bg-violet-500' }, 'trap latino': { solid: 'bg-slate-600' },
  merengue: { solid: 'bg-amber-500' }, salsa: { solid: 'bg-red-500' }, 'rock latino': { solid: 'bg-teal-600' },
};
export const genreColor = (genre?: string) => GENRE_COLORS[genre ?? ''] ?? { solid: 'bg-muted-foreground' };
