import { songsRepo } from '@/data/repositories';
import { api } from '@/lib/api';

type HealableSong = { id: string; title?: string | null; artist?: string | null; youtube_id?: string | null };
export type HealedVideo = { youtube_id: string; thumbnail: string | null };

const availabilityCache = new Map<string, Promise<boolean>>();
const healingBySongId = new Map<string, Promise<HealedVideo | null>>();
const knownBrokenIds = new Set<string>();

export const youtubeMqThumbnailUrl = (youtubeId: string) => `https://img.youtube.com/vi/${youtubeId}/mqdefault.jpg`;

/** YouTube returns a valid-but-blank 90px-tall placeholder image (not a 404) for a dead video id. */
export const checkYouTubeVideoBroken = (youtubeId: string): Promise<boolean> => {
  if (!youtubeId) return Promise.resolve(true);
  const cached = availabilityCache.get(youtubeId);
  if (cached) return cached;

  const promise = new Promise<boolean>((resolve) => {
    const img = new Image();
    img.onload = () => {
      const isPlaceholder = img.naturalHeight === 90;
      if (isPlaceholder) knownBrokenIds.add(youtubeId);
      resolve(isPlaceholder);
    };
    img.onerror = () => { knownBrokenIds.add(youtubeId); resolve(true); };
    img.src = `${youtubeMqThumbnailUrl(youtubeId)}?probe=${Date.now()}`;
  });

  availabilityCache.set(youtubeId, promise);
  return promise;
};

export const healSongYoutubeVideo = (song: HealableSong): Promise<HealedVideo | null> => {
  const existing = healingBySongId.get(song.id);
  if (existing) return existing;

  const promise = (async () => {
    const brokenId = song.youtube_id ?? null;
    if (brokenId) knownBrokenIds.add(brokenId);

    let title = song.title ?? null;
    let artist = song.artist ?? null;
    if (!title) {
      try {
        const fresh = await songsRepo.getOne(song.id);
        title = fresh.title;
        artist = fresh.artist;
      } catch (err) {
        console.error('auto-heal: could not load song metadata', err);
        return null;
      }
    }

    const query = `${title} ${artist ?? ''} official audio`.trim();
    let results: Array<{ videoId: string; title: string }> = [];
    try {
      const data = await api<{ results: Array<{ videoId: string; title: string }> }>(`/api/youtube/search?q=${encodeURIComponent(query)}`);
      results = data.results;
    } catch (err) {
      console.error('auto-heal search failed', err);
      return null;
    }

    for (const result of results) {
      const candidateId = result.videoId;
      if (!candidateId || candidateId === brokenId || knownBrokenIds.has(candidateId)) continue;
      const isBroken = await checkYouTubeVideoBroken(candidateId);
      if (isBroken) continue;

      const thumbnail = `https://i.ytimg.com/vi/${candidateId}/hqdefault.jpg`;
      const healed = { youtube_id: candidateId, thumbnail };
      try {
        await songsRepo.update(song.id, { youtube_id: healed.youtube_id, album_art_url: healed.thumbnail } as never);
      } catch (err) {
        console.error('auto-heal: failed to persist new youtube_id', err);
      }
      return healed;
    }

    console.warn('auto-heal: no working replacement found, hiding song from catalog', { songId: song.id, brokenId });
    try {
      await songsRepo.update(song.id, { youtube_id: undefined } as never);
    } catch (err) {
      console.error('auto-heal: failed to null youtube_id', err);
    }
    return null;
  })().finally(() => { healingBySongId.delete(song.id); });

  healingBySongId.set(song.id, promise);
  return promise;
};
