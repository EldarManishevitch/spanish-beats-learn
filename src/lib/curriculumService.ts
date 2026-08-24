import { curriculumTracksRepo, levelProgressRepo, songCompletionsRepo, songsRepo } from '@/data/repositories';
import { LEVEL_ORDER } from '@/lib/curriculum';
import { isSongReady } from '@/lib/genres';
import type { CefrLevel } from '@/data/types';

/** Load all curriculum tracks (one per CEFR level), in level order. */
export async function getCurriculumTracks() {
  const tracks = await curriculumTracksRepo.list({ sort: '-cefr_level' });
  return tracks.sort((a, b) => LEVEL_ORDER.indexOf(a.cefr_level) - LEVEL_ORDER.indexOf(b.cefr_level));
}

/** Get or create the user's LevelProgress for a CEFR level. */
export async function getOrCreateLevelProgress(userId: string, cefr: CefrLevel) {
  const existing = await levelProgressRepo.list({ filter: `user = "${userId}" && cefr_level = "${cefr}"` });
  if (existing.length) return existing[0];
  return levelProgressRepo.create({ user: userId, cefr_level: cefr, songs_completed: [], certificate_issued: false });
}

/** All of the user's LevelProgress records. */
export function getAllLevelProgress(userId: string) {
  return levelProgressRepo.list({ filter: `user = "${userId}"` });
}

/** All of the user's SongCompletion records. */
export function getSongCompletions(userId: string) {
  return songCompletionsRepo.list({ filter: `user = "${userId}"`, sort: '-created' });
}

/**
 * Record a song exercise completion: create the SongCompletion row, fold it
 * into LevelProgress.songs_completed, and issue a certificate once the
 * track's song quota is hit.
 */
export async function completeSongExercise(userId: string, params: {
  songId: string; quizScore: number; vocabScore: number; chorusScore: number; xpAwarded: number;
}) {
  await songCompletionsRepo.create({
    user: userId,
    song_id: params.songId,
    quiz_score: params.quizScore,
    vocab_score: params.vocabScore,
    chorus_score: params.chorusScore,
    xp_awarded: params.xpAwarded,
    completed_at: new Date().toISOString(),
  });

  const tracks = await getCurriculumTracks();
  const track = tracks.find((t) => (t.song_ids || []).includes(params.songId));
  if (!track) return { levelProgress: null, shouldIssueCertificate: false, track: null };

  const lp = await getOrCreateLevelProgress(userId, track.cefr_level);
  const songsCompleted = Array.isArray(lp.songs_completed) ? [...lp.songs_completed] : [];
  if (!songsCompleted.includes(params.songId)) songsCompleted.push(params.songId);

  const totalXp = (lp.total_xp_earned_at_level || 0) + params.xpAwarded;
  const shouldIssue = !lp.certificate_issued && songsCompleted.length >= (track.songs_needed_to_complete || 8);

  const updated = await levelProgressRepo.update(lp.id, {
    songs_completed: songsCompleted,
    total_xp_earned_at_level: totalXp,
    ...(shouldIssue ? { certificate_issued: true, certificate_issued_at: new Date().toISOString() } : {}),
  });

  return { levelProgress: updated, shouldIssueCertificate: shouldIssue, track };
}

/** Next incomplete, ready song in a track for a given CEFR level. */
export async function getNextSongInTrack(cefr: CefrLevel, completedSongIds: string[] = []) {
  const tracks = await getCurriculumTracks();
  const track = tracks.find((t) => t.cefr_level === cefr);
  if (!track || !track.song_ids?.length) return null;
  const trackSongs = await songsRepo.byIds(track.song_ids);
  return trackSongs.find((s) => isSongReady(s) && !completedSongIds.includes(s.id)) ?? null;
}
