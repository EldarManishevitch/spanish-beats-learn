import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { userProgressRepo } from '@/data/repositories';
import { api } from '@/lib/api';
import type { UserProgress } from '@/data/types';

export const TIER_NAMES: Record<string, string> = {
  A1: 'Novice', A2: 'Amigo', B1: 'Duro', B2: 'Experto', C1: 'Maestro', C2: 'Leyenda',
};

type XpEvent = 'quiz_correct' | 'word_mastered' | 'roleplay_completed' | 'section_completed';

export function useProgress() {
  const { user } = useAuth();
  const [progress, setProgress] = useState<UserProgress | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!user) return setProgress(null);
    const list = await userProgressRepo.list({ filter: `user = "${user.id}"` });
    setProgress(list[0] ?? await userProgressRepo.create({ user: user.id, xp: 0, cefr_level: 'A1' }));
  }, [user]);

  useEffect(() => {
    setLoading(true);
    refresh().finally(() => setLoading(false));
    const onStreakUpdated = () => refresh();
    window.addEventListener('streak-updated', onStreakUpdated);
    return () => window.removeEventListener('streak-updated', onStreakUpdated);
  }, [refresh]);

  const addXp = useCallback(async (eventType: XpEvent, refId?: string) => {
    const ref = refId ?? (eventType === 'roleplay_completed' ? new Date().toISOString().slice(0, 10) : '');
    const result = await api<{ awarded: number; xp?: number }>('/api/xp/add', { body: { eventType, refId: ref } });
    await refresh();
    return result;
  }, [refresh]);

  const recompute = useCallback(async () => {
    const result = await api<{
      mastered_count: number;
      cefr_level: string;
      unlocked_conversations: boolean;
      tier_changed: boolean;
      unlock_changed: boolean;
    }>('/api/cefr/recompute', { body: {} });
    await refresh();
    return result;
  }, [refresh]);

  return { progress, loading, refresh, addXp, recompute };
}
