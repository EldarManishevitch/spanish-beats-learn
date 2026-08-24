// Record shapes for every PocketBase collection (pocketbase/pb_migrations/1700000000_ritmo_schema.js).
// Mirrors the Base44 entity fields 1:1 — see the Architecture Plan's mapping table.

export type CefrLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';
export type Genre = 'reggaeton' | 'bachata' | 'pop latino' | 'trap latino' | 'merengue' | 'salsa' | 'rock latino';
export type Difficulty = 'beginner' | 'intermediate' | 'advanced';
export type SyncStatus = 'pending' | 'fetching_lyrics' | 'translating' | 'ready' | 'ready_synced' | 'ready_unsynced' | 'failed' | 'failed_permanent' | 'static';

export interface BaseRecord {
  id: string;
  created: string;
  updated: string;
}

export interface Song extends BaseRecord {
  title: string;
  artist: string;
  genre?: Genre;
  difficulty?: Difficulty;
  cefr_level?: CefrLevel;
  youtube_id?: string;
  album_art_url?: string;
  preview_seconds?: number;
  is_featured?: boolean;
  is_catalog_default?: boolean;
  is_synced?: boolean;
  sync_status?: SyncStatus;
  sync_offset_seconds?: number;
  retry_count?: number;
  grammar_anchor_note?: string;
}

export interface LyricLine extends BaseRecord {
  song_id: string;
  line_index: number;
  spanish_text: string;
  pronunciation?: string;
  english_translation?: string;
  start_seconds?: number;
  end_seconds?: number;
  is_chorus?: boolean;
}

export interface WeeklyPlanWeek {
  week: number;
  tier: 'Input' | 'Structure' | 'Output' | 'Integration' | 'Assessment';
  anchor_song_id?: string;
  anchor_song_title?: string;
  grammar_focus?: string;
  skill_task?: string;
  is_recycle?: boolean;
  listening_cloze_hint?: string;
}

export interface ExitExam {
  listening?: string;
  reading?: string;
  speaking?: string;
  writing?: string;
}

export interface SupportingSkills {
  reading?: string;
  speaking?: string;
  writing?: string;
}

export interface CurriculumTrack extends BaseRecord {
  cefr_level: CefrLevel;
  level_name: string;
  level_description?: string;
  song_ids?: string[];
  songs_needed_to_complete?: number;
  xp_reward?: number;
  exit_criteria?: string;
  grammar_syllabus?: string[];
  l1_interference?: string[];
  supporting_skills?: SupportingSkills;
  weekly_plan?: WeeklyPlanWeek[];
  exit_exam?: ExitExam;
}

export interface ClozeSentenceData {
  prompt: string;
  answer: string;
  note?: string;
}

export interface GrammarCloze extends BaseRecord {
  cefr_level: CefrLevel;
  title: string;
  instructions?: string;
  sort_order?: number;
  sentences: ClozeSentenceData[];
}

export interface SlangDictionaryEntry extends BaseRecord {
  term: string;
  contextual_meaning?: string;
  is_urban_slang?: boolean;
  literal_meaning?: string;
  english_equivalent?: string;
  example_usage?: string;
  example_song_title?: string;
  example_song_artist?: string;
  song_id?: string;
  lyrics_snippet?: string;
  lyrics_snippet_translation?: string;
}

export interface DailyPhrase extends BaseRecord {
  phrase_date: string;
  spanish_phrase: string;
  english_translation: string;
  pronunciation?: string;
  difficulty?: Difficulty;
}

export interface SavedWord extends BaseRecord {
  user: string;
  word: string;
  english_meaning: string;
  hebrew_translation?: string;
  pronunciation_hint?: string;
  is_slang?: boolean;
  source_song?: string;
  mastered?: boolean;
  knowledge_level?: 'new' | 'known' | 'mastered';
  success_dates?: string[];
}

export interface SearchHistoryEntry extends BaseRecord {
  user: string;
  song_id?: string;
  song_title: string;
  song_artist?: string;
  song_youtube_id?: string;
  viewed_at?: string;
}

export interface PracticeFlag extends BaseRecord {
  user: string;
  word: string;
  miss_count?: number;
  song_id?: string;
}

export interface UserProgress extends BaseRecord {
  user: string;
  xp?: number;
  current_streak?: number;
  best_streak?: number;
  last_activity_date?: string;
  songs_completed?: number;
  achievements?: string[];
  cefr_level?: CefrLevel;
  onboarding_completed?: boolean;
  fav_genres?: string[];
  learning_goal?: string;
  notifications_enabled?: boolean;
  notifications_time?: string;
  unlocked_conversations?: boolean;
  subscription_status?: 'free' | 'pro';
  passport_pro_trial_expires_at?: string;
  last_sent_variant_id?: number;
}

export interface DialogueStep {
  spanish_text: string;
  pronunciation?: string;
  english_translation?: string;
  suggested_reply?: string;
}

export interface RoleplaySession extends BaseRecord {
  user: string;
  scenario_title: string;
  character_name?: string;
  location?: string;
  dialogue_steps?: DialogueStep[];
  voice_mode?: boolean;
  completed?: boolean;
  xp_awarded?: boolean;
}

export interface VoiceAttempt extends BaseRecord {
  user: string;
  session_id: string;
  turn_index: number;
  transcript?: string;
  expected_reply?: string;
  score?: number;
  understood?: boolean;
  feedback_en?: string;
  feedback_es?: string;
  attempts?: number;
  skipped?: boolean;
}

export interface WordScore {
  word: string;
  score: number;
  matched_to?: string;
}

export interface PronunciationAttempt extends BaseRecord {
  user: string;
  song_id?: string;
  line_index?: number;
  spanish_text?: string;
  transcript?: string;
  word_scores?: WordScore[];
  overall_score?: number;
  attempt_number?: number;
}

export interface ConversationMessage {
  role: 'user' | 'assistant';
  content: string;
  translation?: string;
}

export interface Conversation extends BaseRecord {
  user: string;
  title: string;
  scenario?: string;
  roleplay_type?: 'restaurant' | 'market' | 'directions' | 'smalltalk' | 'custom';
  messages?: ConversationMessage[];
}

export interface WeeklyXp extends BaseRecord {
  user: string;
  week_start: string;
  xp_earned?: number;
  lessons_completed?: number;
  songs_completed?: number;
}

export interface GenreStatsEntry extends BaseRecord {
  user: string;
  genre: 'reggaeton' | 'bachata' | 'pop latino' | 'trap latino' | 'salsa';
  songs_completed?: number;
  words_saved?: number;
  total_xp?: number;
  last_practiced?: string;
}

export interface LevelProgress extends BaseRecord {
  user: string;
  cefr_level: CefrLevel;
  songs_completed?: string[];
  certificate_issued?: boolean;
  certificate_issued_at?: string;
  total_xp_earned_at_level?: number;
}

export interface SongCompletion extends BaseRecord {
  user: string;
  song_id: string;
  song_title?: string;
  quiz_score?: number;
  vocab_score?: number;
  chorus_score?: number;
  xp_awarded?: number;
  completed_at?: string;
}

export interface Certificate extends BaseRecord {
  user: string;
  song_id: string;
  song_title: string;
  artist?: string;
  score?: number;
  cefr_level?: CefrLevel;
  certificate_number?: string;
}

export interface DailyLesson extends BaseRecord {
  user: string;
  song_id: string;
  song_title?: string;
  song_artist?: string;
  song_youtube_id?: string;
  song_genre?: string;
  lesson_date: string;
  chorus_line_ids?: string[];
  activity_step?: number;
  quiz_score?: number;
  words_tapped?: string[];
  streak_awarded?: boolean;
  completed?: boolean;
  completed_at?: string;
}

export interface Friendship extends BaseRecord {
  user: string;
  friend_user?: string;
  friend_email: string;
  friend_name?: string;
  status: 'pending' | 'accepted';
}

export interface PushSubscriptionRecord extends BaseRecord {
  user: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}
