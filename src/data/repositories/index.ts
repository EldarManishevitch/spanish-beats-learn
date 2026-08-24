import { makeRepo } from '@/data/repositories/base';
import type {
  Song, LyricLine, CurriculumTrack, GrammarCloze, SlangDictionaryEntry, DailyPhrase,
  SavedWord, SearchHistoryEntry, PracticeFlag, UserProgress, RoleplaySession,
  VoiceAttempt, PronunciationAttempt, Conversation, WeeklyXp, GenreStatsEntry,
  LevelProgress, SongCompletion, Certificate, DailyLesson, Friendship, PushSubscriptionRecord,
} from '@/data/types';
import type { RecordModel } from 'pocketbase';

// One makeRepo() call per collection. Add specialized query methods in this
// same repos object (see songsRepo / curriculumTracksRepo below) rather than
// spinning up a whole new file — a repo only earns its own file when it
// grows real composite logic (curriculum.ts, userProgress.ts).
export const songsRepo = {
  ...makeRepo<Song & RecordModel>('songs'),
  byLevel: (cefr: string) => makeRepo<Song & RecordModel>('songs').list({ filter: `cefr_level = "${cefr}"` }),
  byIds: (ids: string[]) => (ids.length ? makeRepo<Song & RecordModel>('songs').list({ filter: ids.map((id) => `id = "${id}"`).join(' || ') }) : Promise.resolve([])),
  // First song already stored for a YouTube video, or null. Used by SongSearch
  // to short-circuit generation when the track is already in the catalog.
  byYoutubeId: async (youtubeId: string) => {
    if (!youtubeId) return null;
    const rows = await makeRepo<Song & RecordModel>('songs').list({ filter: `youtube_id = "${youtubeId}"` }).catch(() => []);
    return rows[0] ?? null;
  },
  catalogDefaults: () => makeRepo<Song & RecordModel>('songs').list({ filter: 'is_catalog_default = true', sort: 'title' }),
};

export const lyricLinesRepo = {
  ...makeRepo<LyricLine & RecordModel>('lyric_lines'),
  bySong: (songId: string) => makeRepo<LyricLine & RecordModel>('lyric_lines').list({ filter: `song_id = "${songId}"`, sort: 'line_index' }),
};

export const curriculumTracksRepo = makeRepo<CurriculumTrack & RecordModel>('curriculum_tracks');
export const grammarClozeRepo = {
  ...makeRepo<GrammarCloze & RecordModel>('grammar_cloze'),
  byLevel: (cefr: string) => makeRepo<GrammarCloze & RecordModel>('grammar_cloze').list({ filter: `cefr_level = "${cefr}"`, sort: 'sort_order' }),
};
export const slangDictionaryRepo = {
  ...makeRepo<SlangDictionaryEntry & RecordModel>('slang_dictionary'),
  bySong: (songId: string) => makeRepo<SlangDictionaryEntry & RecordModel>('slang_dictionary').list({ filter: `song_id = "${songId}"` }),
};
export const dailyPhrasesRepo = {
  ...makeRepo<DailyPhrase & RecordModel>('daily_phrases'),
  forDate: (date: string) => makeRepo<DailyPhrase & RecordModel>('daily_phrases').getFirst(`phrase_date = "${date}"`),
};

export const savedWordsRepo = makeRepo<SavedWord & RecordModel>('saved_words');
export const searchHistoryRepo = makeRepo<SearchHistoryEntry & RecordModel>('search_history');
export const practiceFlagsRepo = makeRepo<PracticeFlag & RecordModel>('practice_flags');
export const userProgressRepo = makeRepo<UserProgress & RecordModel>('user_progress');
export const roleplaySessionsRepo = makeRepo<RoleplaySession & RecordModel>('roleplay_sessions');
export const voiceAttemptsRepo = makeRepo<VoiceAttempt & RecordModel>('voice_attempts');
export const pronunciationAttemptsRepo = makeRepo<PronunciationAttempt & RecordModel>('pronunciation_attempts');
export const conversationsRepo = makeRepo<Conversation & RecordModel>('conversations');
export const weeklyXpRepo = makeRepo<WeeklyXp & RecordModel>('weekly_xp');
export const genreStatsRepo = makeRepo<GenreStatsEntry & RecordModel>('genre_stats');
export const levelProgressRepo = makeRepo<LevelProgress & RecordModel>('level_progress');
export const songCompletionsRepo = makeRepo<SongCompletion & RecordModel>('song_completions');
export const certificatesRepo = makeRepo<Certificate & RecordModel>('certificates');
export const dailyLessonsRepo = {
  ...makeRepo<DailyLesson & RecordModel>('daily_lessons'),
  forUserAndDate: (userId: string, date: string) =>
    makeRepo<DailyLesson & RecordModel>('daily_lessons').getFirst(`user = "${userId}" && lesson_date = "${date}"`),
};
export const friendshipsRepo = makeRepo<Friendship & RecordModel>('friendships');
export const pushSubscriptionsRepo = makeRepo<PushSubscriptionRecord & RecordModel>('push_subscriptions');

export const translationsCacheRepo = {
  ...makeRepo<{ word: string; translation: string; pronunciation_hint?: string } & RecordModel>('translations_cache'),
  byWord: (word: string) =>
    makeRepo<{ word: string; translation: string; pronunciation_hint?: string } & RecordModel>('translations_cache')
      .getFirst(`word = "${word.toLowerCase()}"`)
      .catch(() => null),
};
export const xpLedgerRepo = makeRepo<{ user: string; event_type: string; ref_id: string; amount: number } & RecordModel>('xp_ledger');

export const dailyPhraseSetsRepo = {
  ...makeRepo<{ user: string; phrase_date: string; phrases: unknown[] } & RecordModel>('daily_phrase_sets'),
  forUserAndDate: (userId: string, date: string) =>
    makeRepo<{ user: string; phrase_date: string; phrases: unknown[] } & RecordModel>('daily_phrase_sets')
      .getFirst(`user = "${userId}" && phrase_date = "${date}"`)
      .catch(() => null),
};
