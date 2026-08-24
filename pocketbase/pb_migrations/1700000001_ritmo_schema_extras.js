/// <reference path="../pb_data/types.d.ts" />

// Two collections borrowed from patterns proven out in the prior
// Supabase/Lovable build of this app (see the app-survey in this session):
// - translations_cache: dedupes AI word-lookup calls across all users.
// - xp_ledger: makes XP awards idempotent via a unique (user, event_type,
//   ref_id) key, instead of a plain read-modify-write counter that can
//   double-award on a retried request.

migrate((app) => {
  const users = app.findCollectionByNameOrId("users");

  const translationsCache = new Collection({
    name: "translations_cache",
    type: "base",
    listRule: "",
    viewRule: "",
    createRule: null,
    updateRule: null,
    deleteRule: null,
    fields: [
      { name: "word", type: "text", required: true, max: 100 },
      { name: "translation", type: "text", required: true, max: 300 },
      { name: "pronunciation_hint", type: "text", max: 200 },
    ],
    indexes: ["CREATE UNIQUE INDEX idx_translations_cache_word ON translations_cache (word)"],
  });
  app.save(translationsCache);

  const xpLedger = new Collection({
    name: "xp_ledger",
    type: "base",
    listRule: "@request.auth.id != \"\" && user = @request.auth.id",
    viewRule: "@request.auth.id != \"\" && user = @request.auth.id",
    createRule: null,
    updateRule: null,
    deleteRule: null,
    fields: [
      { name: "user", type: "relation", required: true, collectionId: users.id, maxSelect: 1, cascadeDelete: true },
      { name: "event_type", type: "select", required: true, maxSelect: 1, values: ["quiz_correct", "word_mastered", "roleplay_completed", "section_completed"] },
      { name: "ref_id", type: "text", required: true, max: 100 },
      { name: "amount", type: "number", required: true, onlyInt: true },
    ],
    indexes: ["CREATE UNIQUE INDEX idx_xp_ledger_dedupe ON xp_ledger (user, event_type, ref_id)"],
  });
  app.save(xpLedger);
}, (app) => {
  for (const name of ["xp_ledger", "translations_cache"]) {
    try { app.delete(app.findCollectionByNameOrId(name)); } catch { /* already gone */ }
  }
});
