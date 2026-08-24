import { useEffect, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Award, Flame, BookMarked } from 'lucide-react';
import { AppLayout } from '@/components/AppLayout';
import { useAuth } from '@/contexts/AuthContext';
import { useProgress, TIER_NAMES } from '@/hooks/useProgress';
import { savedWordsRepo } from '@/data/repositories';

const MASTERY_THRESHOLDS = [
  { level: 'A1', from: 0, to: 20 },
  { level: 'A2', from: 20, to: 50 },
  { level: 'B1', from: 50, to: 100 },
  { level: 'B2', from: 100, to: 200 },
  { level: 'C1', from: 200, to: 350 },
  { level: 'C2', from: 350, to: 350 },
];

function masteryTier(masteredCount: number) {
  const foundIndex = MASTERY_THRESHOLDS.findIndex((t) => masteredCount < t.to);
  const tierIndex = foundIndex !== -1 ? foundIndex : MASTERY_THRESHOLDS.length - 1;
  const tier = MASTERY_THRESHOLDS[tierIndex];
  const levelProgress = tier.to > tier.from ? Math.min(100, ((masteredCount - tier.from) / (tier.to - tier.from)) * 100) : 100;
  const nextTier = MASTERY_THRESHOLDS[tierIndex + 1];
  return {
    level: tier.level,
    levelProgress,
    nextLevel: nextTier ? nextTier.level : tier.level,
    wordsToNext: nextTier ? Math.max(0, tier.to - masteredCount) : 0,
  };
}

export default function Profile() {
  const { user, signOut } = useAuth();
  const { progress } = useProgress();
  const [masteredCount, setMasteredCount] = useState(0);

  useEffect(() => {
    if (!user) return;
    savedWordsRepo.list({ filter: `user = "${user.id}" && knowledge_level = "mastered"` }).then((words) => setMasteredCount(words.length));
  }, [user]);

  const tier = masteryTier(masteredCount);

  return (
    <AppLayout>
    <div className="max-w-2xl mx-auto px-4 sm:px-6 pt-6 pb-24">
      <Helmet><title>Profile — Ritmo</title></Helmet>

      <h1 className="text-2xl font-bold text-foreground mb-1">{user?.display_name || user?.email}</h1>
      <p className="text-sm text-muted-foreground mb-6">{user?.email}</p>

      <div className="grid grid-cols-3 gap-3 mb-6">
        <div className="rounded-2xl bg-card border border-border p-4 text-center">
          <Award className="h-5 w-5 text-primary mx-auto mb-1" />
          <p className="text-lg font-bold text-foreground">{progress?.xp ?? 0}</p>
          <p className="text-[11px] text-muted-foreground">XP</p>
        </div>
        <div className="rounded-2xl bg-card border border-border p-4 text-center">
          <Flame className="h-5 w-5 text-orange-500 mx-auto mb-1" />
          <p className="text-lg font-bold text-foreground">{progress?.current_streak ?? 0}</p>
          <p className="text-[11px] text-muted-foreground">Day streak</p>
        </div>
        <div className="rounded-2xl bg-card border border-border p-4 text-center">
          <BookMarked className="h-5 w-5 text-emerald-500 mx-auto mb-1" />
          <p className="text-lg font-bold text-foreground">{masteredCount}</p>
          <p className="text-[11px] text-muted-foreground">Words mastered</p>
        </div>
      </div>

      <div className="rounded-2xl bg-card border border-border p-5 mb-6">
        <div className="flex items-center justify-between mb-2">
          <div>
            <p className="text-xs text-muted-foreground uppercase tracking-wide font-semibold">Vocabulary mastery</p>
            <h2 className="text-lg font-bold text-foreground">{tier.level} · {TIER_NAMES[tier.level]}</h2>
          </div>
          {tier.wordsToNext > 0 && <p className="text-xs text-muted-foreground">{tier.wordsToNext} words to {tier.nextLevel}</p>}
        </div>
        <div className="h-2 rounded-full bg-muted overflow-hidden"><div className="h-full rounded-full bg-primary transition-all" style={{ width: `${tier.levelProgress}%` }} /></div>
      </div>

      <div className="rounded-2xl bg-card border border-border p-5 mb-6">
        <p className="text-xs text-muted-foreground uppercase tracking-wide font-semibold mb-1">Curriculum level</p>
        <h2 className="text-lg font-bold text-foreground">{progress?.cefr_level ?? 'A1'}</h2>
      </div>

      <button onClick={() => signOut()} className="text-sm font-semibold text-destructive">Sign out</button>
    </div>
    </AppLayout>
  );
}
