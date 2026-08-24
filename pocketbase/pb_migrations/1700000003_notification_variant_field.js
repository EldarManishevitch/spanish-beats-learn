/// <reference path="../pb_data/types.d.ts" />

// Dormant feature carried over from the prior build (src/lib/notificationEngine.ts
// has no caller yet, but the field exists so it's ready to wire up).
migrate((app) => {
  const col = app.findCollectionByNameOrId('user_progress');
  col.fields.add(new Field({ name: 'last_sent_variant_id', type: 'number', onlyInt: true }));
  app.save(col);
}, (app) => {
  const col = app.findCollectionByNameOrId('user_progress');
  col.fields.removeByName('last_sent_variant_id');
  app.save(col);
});
