import { userProgressRepo } from '@/data/repositories';

// Curated, culturally-contextual notification copy. Kept internal only —
// never rendered in user-facing settings views. Order is intentional (index
// is the variant id stored in user_progress.last_sent_variant_id). Dormant:
// nothing calls getNextNotificationForUser yet — the delivery scheduler this
// would feed doesn't exist in this build either.
export const NOTIFICATION_VARIANTS: readonly string[] = [
  "The weekend is near! Learn 3 key slang words from Romeo Santos' newest track before heading out to the club tonight 🕺🔥",
  "🌴 New Bad Bunny drop just landed. Decode the chorus in 60 seconds before your friends do.",
  "Karaoke night incoming? Master one Bachata chorus tonight and own the room 🎤",
  "Streak alert 🔥 — 90 seconds of lyrics keeps your streak alive and your Spanish sharp.",
  "Reggaeton recap: the 5 slang words from this week's top track, ready when you are.",
];

/** Picks a random variant, excluding `lastIndex` so it never repeats back-to-back. */
export function pickNextVariantIndex(poolSize: number, lastIndex: number | null | undefined): number {
  if (poolSize <= 0) return 0;
  if (poolSize === 1) return 0;
  let next = Math.floor(Math.random() * poolSize);
  if (lastIndex == null) return next;
  if (next === lastIndex) next = (next + 1 + Math.floor(Math.random() * (poolSize - 1))) % poolSize;
  return next;
}

/** Resolves the next notification message for a user and persists the choice. */
export async function getNextNotificationForUser(userId: string): Promise<{ index: number; message: string }> {
  const rows = await userProgressRepo.list({ filter: `user = "${userId}"` });
  const row = rows[0];
  const next = pickNextVariantIndex(NOTIFICATION_VARIANTS.length, row?.last_sent_variant_id ?? null);

  if (row) await userProgressRepo.update(row.id, { last_sent_variant_id: next });
  else await userProgressRepo.create({ user: userId, last_sent_variant_id: next } as never);

  return { index: next, message: NOTIFICATION_VARIANTS[next] };
}
