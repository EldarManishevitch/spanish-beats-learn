/// <reference path="../pb_data/types.d.ts" />

// Ritmo — full PocketBase schema.
// One migration, dependency order: reference data -> songs -> lyric_lines ->
// user-owned collections. Mirrors the 23 Base44 entities from the Architecture
// Plan's mapping table 1:1, plus grammar_cloze (added during the curriculum
// build-out this session, not yet reflected in the plan's entity count).
//
// Run with: pocketbase migrate up   (from inside pocketbase/)

migrate((app) => {
  const now = () => new Date().toISOString();

  // ---- users: extend the built-in auth collection --------------------------
  const users = app.findCollectionByNameOrId("users");
  users.fields.add(new Field({
    name: "role",
    type: "select",
    required: true,
    maxSelect: 1,
    values: ["user", "admin"],
  }));
  users.fields.add(new Field({ name: "display_name", type: "text", max: 120 }));
  app.save(users);

  const PUBLIC_READ_ADMIN_WRITE = {
    listRule: "",
    viewRule: "",
    createRule: "@request.auth.role = 'admin'",
    updateRule: "@request.auth.role = 'admin'",
    deleteRule: "@request.auth.role = 'admin'",
  };
  const OWNER_ONLY = (userField = "user") => ({
    listRule: `@request.auth.id != "" && ${userField} = @request.auth.id`,
    viewRule: `@request.auth.id != "" && ${userField} = @request.auth.id`,
    createRule: `@request.auth.id != "" && ${userField} = @request.auth.id`,
    updateRule: `@request.auth.id != "" && ${userField} = @request.auth.id`,
    deleteRule: `@request.auth.id != "" && ${userField} = @request.auth.id`,
  });

  // ---- songs -----------------------------------------------------------
  const songs = new Collection({
    name: "songs",
    type: "base",
    ...PUBLIC_READ_ADMIN_WRITE,
    fields: [
      { name: "title", type: "text", required: true, max: 200 },
      { name: "artist", type: "text", required: true, max: 200 },
      { name: "genre", type: "select", maxSelect: 1, values: ["reggaeton", "bachata", "pop latino", "trap latino", "merengue", "salsa", "rock latino"] },
      { name: "difficulty", type: "select", maxSelect: 1, values: ["beginner", "intermediate", "advanced"] },
      { name: "cefr_level", type: "select", maxSelect: 1, values: ["A1", "A2", "B1", "B2", "C1", "C2"] },
      { name: "youtube_id", type: "text", max: 32 },
      { name: "album_art_url", type: "url" },
      { name: "preview_seconds", type: "number", onlyInt: true },
      { name: "is_featured", type: "bool" },
      { name: "is_catalog_default", type: "bool" },
      { name: "is_synced", type: "bool" },
      { name: "sync_status", type: "select", maxSelect: 1, values: ["pending", "fetching_lyrics", "translating", "ready", "ready_synced", "ready_unsynced", "failed", "failed_permanent", "static"] },
      { name: "sync_offset_seconds", type: "number" },
      { name: "retry_count", type: "number", onlyInt: true },
      { name: "grammar_anchor_note", type: "text", max: 500 },
    ],
    indexes: ["CREATE UNIQUE INDEX idx_songs_youtube_id ON songs (youtube_id) WHERE youtube_id != ''"],
  });
  app.save(songs);

  // ---- curriculum_tracks -------------------------------------------------
  const curriculumTracks = new Collection({
    name: "curriculum_tracks",
    type: "base",
    ...PUBLIC_READ_ADMIN_WRITE,
    fields: [
      { name: "cefr_level", type: "select", required: true, maxSelect: 1, values: ["A1", "A2", "B1", "B2", "C1", "C2"] },
      { name: "level_name", type: "text", required: true, max: 60 },
      { name: "level_description", type: "text", max: 1000 },
      { name: "song_ids", type: "relation", collectionId: songs.id, maxSelect: 999 },
      { name: "songs_needed_to_complete", type: "number", onlyInt: true },
      { name: "xp_reward", type: "number", onlyInt: true },
      { name: "exit_criteria", type: "text", max: 1000 },
      { name: "grammar_syllabus", type: "json" },
      { name: "l1_interference", type: "json" },
      { name: "supporting_skills", type: "json" },
      { name: "weekly_plan", type: "json" },
      { name: "exit_exam", type: "json" },
    ],
    indexes: ["CREATE UNIQUE INDEX idx_curriculum_tracks_level ON curriculum_tracks (cefr_level)"],
  });
  app.save(curriculumTracks);

  // ---- grammar_cloze ------------------------------------------------------
  const grammarCloze = new Collection({
    name: "grammar_cloze",
    type: "base",
    ...PUBLIC_READ_ADMIN_WRITE,
    fields: [
      { name: "cefr_level", type: "select", required: true, maxSelect: 1, values: ["A1", "A2", "B1", "B2", "C1", "C2"] },
      { name: "title", type: "text", required: true, max: 120 },
      { name: "instructions", type: "text", max: 400 },
      { name: "sort_order", type: "number", onlyInt: true },
      { name: "sentences", type: "json" },
    ],
  });
  app.save(grammarCloze);

  // ---- slang_dictionary ---------------------------------------------------
  const slangDictionary = new Collection({
    name: "slang_dictionary",
    type: "base",
    ...PUBLIC_READ_ADMIN_WRITE,
    fields: [
      { name: "term", type: "text", required: true, max: 100 },
      { name: "contextual_meaning", type: "text", max: 500 },
      { name: "is_urban_slang", type: "bool" },
      { name: "literal_meaning", type: "text", max: 300 },
      { name: "english_equivalent", type: "text", max: 200 },
      { name: "example_usage", type: "text", max: 400 },
      { name: "example_song_title", type: "text", max: 200 },
      { name: "example_song_artist", type: "text", max: 200 },
      { name: "song_id", type: "relation", collectionId: songs.id, maxSelect: 1 },
      { name: "lyrics_snippet", type: "text", max: 400 },
      { name: "lyrics_snippet_translation", type: "text", max: 400 },
    ],
  });
  app.save(slangDictionary);

  // ---- daily_phrases --------------------------------------------------
  const dailyPhrases = new Collection({
    name: "daily_phrases",
    type: "base",
    ...PUBLIC_READ_ADMIN_WRITE,
    fields: [
      { name: "phrase_date", type: "date", required: true },
      { name: "spanish_phrase", type: "text", required: true, max: 300 },
      { name: "english_translation", type: "text", required: true, max: 300 },
      { name: "pronunciation", type: "text", max: 300 },
      { name: "difficulty", type: "select", maxSelect: 1, values: ["beginner", "intermediate", "advanced"] },
    ],
    indexes: ["CREATE UNIQUE INDEX idx_daily_phrases_date ON daily_phrases (phrase_date)"],
  });
  app.save(dailyPhrases);

  // ---- lyric_lines (relates to songs) --------------------------------------
  const lyricLines = new Collection({
    name: "lyric_lines",
    type: "base",
    listRule: "",
    viewRule: "",
    createRule: "@request.auth.role = 'admin'",
    updateRule: "@request.auth.role = 'admin'",
    deleteRule: "@request.auth.role = 'admin'",
    fields: [
      { name: "song_id", type: "relation", required: true, collectionId: songs.id, maxSelect: 1, cascadeDelete: true },
      { name: "line_index", type: "number", required: true, onlyInt: true },
      { name: "spanish_text", type: "text", required: true, max: 400 },
      { name: "pronunciation", type: "text", max: 400 },
      { name: "english_translation", type: "text", max: 400 },
      { name: "start_seconds", type: "number" },
      { name: "end_seconds", type: "number" },
      { name: "is_chorus", type: "bool" },
    ],
    indexes: ["CREATE INDEX idx_lyric_lines_song ON lyric_lines (song_id, line_index)"],
  });
  app.save(lyricLines);

  // ---- user-owned collections ----------------------------------------------
  const savedWords = new Collection({
    name: "saved_words",
    type: "base",
    ...OWNER_ONLY(),
    fields: [
      { name: "user", type: "relation", required: true, collectionId: users.id, maxSelect: 1, cascadeDelete: true },
      { name: "word", type: "text", required: true, max: 100 },
      { name: "english_meaning", type: "text", required: true, max: 300 },
      { name: "hebrew_translation", type: "text", max: 300 },
      { name: "pronunciation_hint", type: "text", max: 200 },
      { name: "is_slang", type: "bool" },
      { name: "source_song", type: "relation", collectionId: songs.id, maxSelect: 1 },
      { name: "mastered", type: "bool" },
      { name: "knowledge_level", type: "select", maxSelect: 1, values: ["new", "known", "mastered"] },
      { name: "success_dates", type: "json" },
    ],
  });
  app.save(savedWords);

  const searchHistory = new Collection({
    name: "search_history",
    type: "base",
    ...OWNER_ONLY(),
    fields: [
      { name: "user", type: "relation", required: true, collectionId: users.id, maxSelect: 1, cascadeDelete: true },
      { name: "song_id", type: "relation", collectionId: songs.id, maxSelect: 1 },
      { name: "song_title", type: "text", required: true, max: 200 },
      { name: "song_artist", type: "text", max: 200 },
      { name: "song_youtube_id", type: "text", max: 32 },
      { name: "viewed_at", type: "date" },
    ],
  });
  app.save(searchHistory);

  const practiceFlags = new Collection({
    name: "practice_flags",
    type: "base",
    ...OWNER_ONLY(),
    fields: [
      { name: "user", type: "relation", required: true, collectionId: users.id, maxSelect: 1, cascadeDelete: true },
      { name: "word", type: "text", required: true, max: 100 },
      { name: "miss_count", type: "number", onlyInt: true },
      { name: "song_id", type: "relation", collectionId: songs.id, maxSelect: 1 },
    ],
  });
  app.save(practiceFlags);

  const userProgress = new Collection({
    name: "user_progress",
    type: "base",
    listRule: "@request.auth.id != \"\" && user = @request.auth.id",
    viewRule: "@request.auth.id != \"\" && user = @request.auth.id",
    createRule: "@request.auth.id != \"\" && user = @request.auth.id",
    updateRule: "@request.auth.id != \"\" && user = @request.auth.id",
    deleteRule: "@request.auth.id != \"\" && user = @request.auth.id",
    fields: [
      { name: "user", type: "relation", required: true, collectionId: users.id, maxSelect: 1, cascadeDelete: true },
      { name: "xp", type: "number", onlyInt: true },
      { name: "current_streak", type: "number", onlyInt: true },
      { name: "best_streak", type: "number", onlyInt: true },
      { name: "last_activity_date", type: "date" },
      { name: "songs_completed", type: "number", onlyInt: true },
      { name: "achievements", type: "json" },
      { name: "cefr_level", type: "select", maxSelect: 1, values: ["A1", "A2", "B1", "B2", "C1", "C2"] },
      { name: "onboarding_completed", type: "bool" },
      { name: "fav_genres", type: "json" },
      { name: "learning_goal", type: "text", max: 300 },
      { name: "notifications_enabled", type: "bool" },
      { name: "notifications_time", type: "text", max: 5 },
      { name: "unlocked_conversations", type: "bool" },
      { name: "subscription_status", type: "select", maxSelect: 1, values: ["free", "pro"] },
      { name: "passport_pro_trial_expires_at", type: "date" },
    ],
    indexes: ["CREATE UNIQUE INDEX idx_user_progress_user ON user_progress (user)"],
  });
  app.save(userProgress);
  // NOTE: subscription_status is listed as owner-writable above for local
  // dev simplicity. In production, tighten updateRule to exclude that field
  // (PocketBase supports per-field update rules) and have only the Stripe
  // webhook service (using the admin/service key) write it.

  const roleplaySessions = new Collection({
    name: "roleplay_sessions",
    type: "base",
    ...OWNER_ONLY(),
    fields: [
      { name: "user", type: "relation", required: true, collectionId: users.id, maxSelect: 1, cascadeDelete: true },
      { name: "scenario_title", type: "text", required: true, max: 200 },
      { name: "character_name", type: "text", max: 100 },
      { name: "location", type: "text", max: 200 },
      { name: "dialogue_steps", type: "json" },
      { name: "voice_mode", type: "bool" },
      { name: "completed", type: "bool" },
      { name: "xp_awarded", type: "bool" },
    ],
  });
  app.save(roleplaySessions);

  const voiceAttempts = new Collection({
    name: "voice_attempts",
    type: "base",
    ...OWNER_ONLY(),
    fields: [
      { name: "user", type: "relation", required: true, collectionId: users.id, maxSelect: 1, cascadeDelete: true },
      { name: "session_id", type: "relation", collectionId: roleplaySessions.id, maxSelect: 1, cascadeDelete: true },
      { name: "turn_index", type: "number", onlyInt: true },
      { name: "transcript", type: "text", max: 1000 },
      { name: "expected_reply", type: "text", max: 1000 },
      { name: "score", type: "number", onlyInt: true },
      { name: "understood", type: "bool" },
      { name: "feedback_en", type: "text", max: 500 },
      { name: "feedback_es", type: "text", max: 500 },
      { name: "attempts", type: "number", onlyInt: true },
      { name: "skipped", type: "bool" },
    ],
  });
  app.save(voiceAttempts);

  const pronunciationAttempts = new Collection({
    name: "pronunciation_attempts",
    type: "base",
    ...OWNER_ONLY(),
    fields: [
      { name: "user", type: "relation", required: true, collectionId: users.id, maxSelect: 1, cascadeDelete: true },
      { name: "song_id", type: "relation", collectionId: songs.id, maxSelect: 1 },
      { name: "line_index", type: "number", onlyInt: true },
      { name: "spanish_text", type: "text", max: 400 },
      { name: "transcript", type: "text", max: 400 },
      { name: "word_scores", type: "json" },
      { name: "overall_score", type: "number", onlyInt: true },
      { name: "attempt_number", type: "number", onlyInt: true },
    ],
  });
  app.save(pronunciationAttempts);

  const conversations = new Collection({
    name: "conversations",
    type: "base",
    ...OWNER_ONLY(),
    fields: [
      { name: "user", type: "relation", required: true, collectionId: users.id, maxSelect: 1, cascadeDelete: true },
      { name: "title", type: "text", required: true, max: 200 },
      { name: "scenario", type: "text", max: 1000 },
      { name: "roleplay_type", type: "select", maxSelect: 1, values: ["restaurant", "market", "directions", "smalltalk", "custom"] },
      { name: "messages", type: "json" },
    ],
  });
  app.save(conversations);

  const weeklyXp = new Collection({
    name: "weekly_xp",
    type: "base",
    ...OWNER_ONLY(),
    fields: [
      { name: "user", type: "relation", required: true, collectionId: users.id, maxSelect: 1, cascadeDelete: true },
      { name: "week_start", type: "date", required: true },
      { name: "xp_earned", type: "number", onlyInt: true },
      { name: "lessons_completed", type: "number", onlyInt: true },
      { name: "songs_completed", type: "number", onlyInt: true },
    ],
    indexes: ["CREATE UNIQUE INDEX idx_weekly_xp_user_week ON weekly_xp (user, week_start)"],
  });
  app.save(weeklyXp);

  const genreStats = new Collection({
    name: "genre_stats",
    type: "base",
    ...OWNER_ONLY(),
    fields: [
      { name: "user", type: "relation", required: true, collectionId: users.id, maxSelect: 1, cascadeDelete: true },
      { name: "genre", type: "select", required: true, maxSelect: 1, values: ["reggaeton", "bachata", "pop latino", "trap latino", "salsa"] },
      { name: "songs_completed", type: "number", onlyInt: true },
      { name: "words_saved", type: "number", onlyInt: true },
      { name: "total_xp", type: "number", onlyInt: true },
      { name: "last_practiced", type: "date" },
    ],
    indexes: ["CREATE UNIQUE INDEX idx_genre_stats_user_genre ON genre_stats (user, genre)"],
  });
  app.save(genreStats);

  const levelProgress = new Collection({
    name: "level_progress",
    type: "base",
    ...OWNER_ONLY(),
    fields: [
      { name: "user", type: "relation", required: true, collectionId: users.id, maxSelect: 1, cascadeDelete: true },
      { name: "cefr_level", type: "select", required: true, maxSelect: 1, values: ["A1", "A2", "B1", "B2", "C1", "C2"] },
      { name: "songs_completed", type: "json" },
      { name: "certificate_issued", type: "bool" },
      { name: "certificate_issued_at", type: "date" },
      { name: "total_xp_earned_at_level", type: "number", onlyInt: true },
    ],
    indexes: ["CREATE UNIQUE INDEX idx_level_progress_user_level ON level_progress (user, cefr_level)"],
  });
  app.save(levelProgress);

  const songCompletions = new Collection({
    name: "song_completions",
    type: "base",
    ...OWNER_ONLY(),
    fields: [
      { name: "user", type: "relation", required: true, collectionId: users.id, maxSelect: 1, cascadeDelete: true },
      { name: "song_id", type: "relation", required: true, collectionId: songs.id, maxSelect: 1 },
      { name: "song_title", type: "text", max: 200 },
      { name: "quiz_score", type: "number", onlyInt: true },
      { name: "vocab_score", type: "number", onlyInt: true },
      { name: "chorus_score", type: "number", onlyInt: true },
      { name: "xp_awarded", type: "number", onlyInt: true },
      { name: "completed_at", type: "date" },
    ],
  });
  app.save(songCompletions);

  const certificates = new Collection({
    name: "certificates",
    type: "base",
    ...OWNER_ONLY(),
    fields: [
      { name: "user", type: "relation", required: true, collectionId: users.id, maxSelect: 1, cascadeDelete: true },
      { name: "song_id", type: "relation", required: true, collectionId: songs.id, maxSelect: 1 },
      { name: "song_title", type: "text", required: true, max: 200 },
      { name: "artist", type: "text", max: 200 },
      { name: "score", type: "number", onlyInt: true },
      { name: "cefr_level", type: "select", maxSelect: 1, values: ["A1", "A2", "B1", "B2", "C1", "C2"] },
      { name: "certificate_number", type: "text", max: 60 },
    ],
    indexes: ["CREATE UNIQUE INDEX idx_certificates_number ON certificates (certificate_number) WHERE certificate_number != ''"],
  });
  app.save(certificates);

  const dailyLessons = new Collection({
    name: "daily_lessons",
    type: "base",
    ...OWNER_ONLY(),
    fields: [
      { name: "user", type: "relation", required: true, collectionId: users.id, maxSelect: 1, cascadeDelete: true },
      { name: "song_id", type: "relation", required: true, collectionId: songs.id, maxSelect: 1 },
      { name: "song_title", type: "text", max: 200 },
      { name: "song_artist", type: "text", max: 200 },
      { name: "song_youtube_id", type: "text", max: 32 },
      { name: "song_genre", type: "text", max: 60 },
      { name: "lesson_date", type: "date", required: true },
      { name: "chorus_line_ids", type: "json" },
      { name: "activity_step", type: "number", onlyInt: true },
      { name: "quiz_score", type: "number", onlyInt: true },
      { name: "words_tapped", type: "json" },
      { name: "streak_awarded", type: "bool" },
      { name: "completed", type: "bool" },
      { name: "completed_at", type: "date" },
    ],
    indexes: ["CREATE UNIQUE INDEX idx_daily_lessons_user_date ON daily_lessons (user, lesson_date)"],
  });
  app.save(dailyLessons);

  const friendships = new Collection({
    name: "friendships",
    type: "base",
    listRule: "@request.auth.id != \"\" && (user = @request.auth.id || friend_user = @request.auth.id)",
    viewRule: "@request.auth.id != \"\" && (user = @request.auth.id || friend_user = @request.auth.id)",
    createRule: "@request.auth.id != \"\" && user = @request.auth.id",
    updateRule: "@request.auth.id != \"\" && (user = @request.auth.id || friend_user = @request.auth.id)",
    deleteRule: "@request.auth.id != \"\" && (user = @request.auth.id || friend_user = @request.auth.id)",
    fields: [
      { name: "user", type: "relation", required: true, collectionId: users.id, maxSelect: 1, cascadeDelete: true },
      { name: "friend_user", type: "relation", collectionId: users.id, maxSelect: 1 },
      { name: "friend_email", type: "email", required: true },
      { name: "friend_name", type: "text", max: 120 },
      { name: "status", type: "select", required: true, maxSelect: 1, values: ["pending", "accepted"] },
    ],
  });
  app.save(friendships);

  const pushSubscriptions = new Collection({
    name: "push_subscriptions",
    type: "base",
    ...OWNER_ONLY(),
    fields: [
      { name: "user", type: "relation", required: true, collectionId: users.id, maxSelect: 1, cascadeDelete: true },
      { name: "endpoint", type: "url", required: true },
      { name: "p256dh", type: "text", required: true, max: 200 },
      { name: "auth", type: "text", required: true, max: 200 },
    ],
  });
  app.save(pushSubscriptions);

}, (app) => {
  // Down migration: drop everything this migration created, in reverse order.
  const names = [
    "push_subscriptions", "friendships", "daily_lessons", "certificates",
    "song_completions", "level_progress", "genre_stats", "weekly_xp",
    "conversations", "pronunciation_attempts", "voice_attempts",
    "roleplay_sessions", "user_progress", "practice_flags", "search_history",
    "saved_words", "lyric_lines", "daily_phrases", "slang_dictionary",
    "grammar_cloze", "curriculum_tracks", "songs",
  ];
  for (const name of names) {
    try {
      app.delete(app.findCollectionByNameOrId(name));
    } catch { /* already gone */ }
  }
  const users = app.findCollectionByNameOrId("users");
  users.fields.removeByName("role");
  users.fields.removeByName("display_name");
  app.save(users);
});
