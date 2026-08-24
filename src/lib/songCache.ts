import { songsRepo, lyricLinesRepo } from '@/data/repositories';
import type { Song, LyricLine } from '@/data/types';

type OptimisticMeta = { title: string; artist: string; thumbnail?: string | null };
type Entry = {
  song?: Song;
  lines?: LyricLine[];
  promise?: Promise<void>;
  optimistic?: OptimisticMeta;
  generation?: Promise<{ songId?: string; error?: string }>;
  resolvedSongId?: string;
};

const cache = new Map<string, Entry>();
const ytCache = new Map<string, Entry>();

export const prefetchSong = (id: string) => {
  if (!id || cache.get(id)?.song) return;
  const existing = cache.get(id);
  if (existing?.promise) return;
  const entry: Entry = existing ?? {};
  entry.promise = (async () => {
    const [song, lines] = await Promise.all([
      songsRepo.getOne(id).catch(() => undefined),
      lyricLinesRepo.bySong(id).catch(() => []),
    ]);
    entry.song = song;
    entry.lines = entry.lines ?? lines ?? [];
  })();
  cache.set(id, entry);
};

export const getCachedSong = (id: string) => cache.get(id);

export const prefetchByYoutubeId = (youtube_id: string, meta: OptimisticMeta) => {
  if (!youtube_id) return;
  const existing = ytCache.get(youtube_id) ?? {};
  existing.optimistic = meta;
  existing.song = existing.song ?? ({
    id: '', title: meta.title, artist: meta.artist, genre: undefined, youtube_id, album_art_url: meta.thumbnail ?? undefined,
  } as unknown as Song);
  ytCache.set(youtube_id, existing);
};

export const getCachedByYoutubeId = (youtube_id: string) => ytCache.get(youtube_id);

export const registerGeneration = (
  youtube_id: string,
  generation: Promise<{ songId?: string; error?: string }>,
) => {
  const entry = ytCache.get(youtube_id) ?? {};
  entry.generation = generation.then((res) => {
    const songId = res?.songId;
    if (songId) {
      entry.resolvedSongId = songId;
      const idEntry: Entry = cache.get(songId) ?? {};
      if (entry.optimistic) {
        idEntry.song = idEntry.song ?? ({
          id: songId, title: entry.optimistic.title, artist: entry.optimistic.artist, genre: undefined,
          youtube_id, album_art_url: entry.optimistic.thumbnail ?? undefined,
        } as unknown as Song);
      }
      cache.set(songId, idEntry);
      prefetchSong(songId);
    }
    return res;
  });
  ytCache.set(youtube_id, entry);
  return entry.generation;
};
