/// <reference path="../pb_data/types.d.ts" />

// Per-user AI-generated daily phrase sets (Conversations page) — distinct
// from `daily_phrases`, which is one editorial phrase-of-the-day shared by
// everyone. This one is owner-only and cached per (user, date) so repeated
// visits in the same day don't re-call the LLM.

migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  const col = new Collection({
    name: "daily_phrase_sets",
    type: "base",
    listRule: "@request.auth.id != \"\" && user = @request.auth.id",
    viewRule: "@request.auth.id != \"\" && user = @request.auth.id",
    createRule: "@request.auth.id != \"\" && user = @request.auth.id",
    updateRule: "@request.auth.id != \"\" && user = @request.auth.id",
    deleteRule: "@request.auth.id != \"\" && user = @request.auth.id",
    fields: [
      { name: "user", type: "relation", required: true, collectionId: users.id, maxSelect: 1, cascadeDelete: true },
      { name: "phrase_date", type: "date", required: true },
      { name: "phrases", type: "json" },
    ],
    indexes: ["CREATE UNIQUE INDEX idx_daily_phrase_sets_user_date ON daily_phrase_sets (user, phrase_date)"],
  });
  app.save(col);
}, (app) => {
  try { app.delete(app.findCollectionByNameOrId("daily_phrase_sets")); } catch { /* already gone */ }
});
