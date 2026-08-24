import PocketBase from 'pocketbase';
import { env } from './env.js';

// One privileged client for the whole service, used for writes the
// per-request user client isn't allowed to make (e.g. songs/lyric_lines,
// xp_ledger, translations_cache — all admin-write-only per the migration's
// collection rules). Auth'd lazily so a missing admin password doesn't
// crash routes that don't need it.
let authed = false;
export const pbAdmin = new PocketBase(env.POCKETBASE_URL);

export async function ensureAdminAuth() {
  if (authed && pbAdmin.authStore.isValid) return pbAdmin;
  if (!env.PB_ADMIN_EMAIL || !env.PB_ADMIN_PASSWORD) {
    throw new Error('PB_ADMIN_EMAIL / PB_ADMIN_PASSWORD not set — required for privileged writes');
  }
  await pbAdmin.collection('_superusers').authWithPassword(env.PB_ADMIN_EMAIL, env.PB_ADMIN_PASSWORD);
  authed = true;
  return pbAdmin;
}

/** A PocketBase client scoped to one request's user token — for writes that should run as that user under normal collection rules. */
export function pbAsUser(token: string) {
  const client = new PocketBase(env.POCKETBASE_URL);
  client.authStore.save(token, null);
  return client;
}
