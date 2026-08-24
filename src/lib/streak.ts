import { api } from '@/lib/api';

/** Only "quiz_completed" is accepted server-side — streaks can't be earned passively. */
export async function touchStreak(reason: 'quiz_completed') {
  const result = await api('/api/streak/touch', { body: { reason } });
  window.dispatchEvent(new CustomEvent('streak-updated'));
  return result;
}
