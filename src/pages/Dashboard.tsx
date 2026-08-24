import { type MouseEvent, useCallback, useEffect, useMemo, useState } from "react";
import { Helmet } from "react-helmet-async";
import { Link, useNavigate } from "react-router-dom";
import { AppLayout } from "@/components/AppLayout";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Play, Sparkles, Music2, Flame, Rocket } from "lucide-react";
import { SongSearch } from "@/components/SongSearch";
import { SiteTour } from "@/components/SiteTour";
import { prefetchSong } from "@/lib/songCache";
import { OnboardingWizard } from "@/components/OnboardingWizard";
import { useAuth } from "@/contexts/AuthContext";
import { useProgress } from "@/hooks/useProgress";
import { checkYouTubeVideoBroken, healSongYoutubeVideo } from "@/lib/youtubeHealing";
import { songsRepo, searchHistoryRepo, slangDictionaryRepo, userProgressRepo } from "@/data/repositories";
import { songCefrLevel } from "@/lib/cefr";
import { LEVEL_ORDER } from "@/lib/curriculum";
import type { Song as SongRecord, SlangDictionaryEntry } from "@/data/types";

const CEFR_RANK: Record<string, number> = Object.fromEntries(LEVEL_ORDER.map((l, i) => [l, i + 1]));

// Seeded RNG so today's pick is stable across reloads but rotates daily.
const hashSeed = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
};
const mulberry32 = (seed: number) => () => {
  let t = (seed += 0x6D2B79F5);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const seededShuffle = <T,>(arr: T[], seed: string): T[] => {
  const rand = mulberry32(hashSeed(seed));
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

type Song = SongRecord;

// Hoisted out of Dashboard so the component identity is stable across renders.
const SongCard = ({ s, challenge, onHealed, onBroken }: {
  s: Song; challenge?: boolean;
  onHealed?: (songId: string, healed: { youtube_id: string; thumbnail: string | null }) => void;
  onBroken?: (songId: string) => void;
}) => {
  const navigate = useNavigate();
  const [displaySong, setDisplaySong] = useState(s);
  const [checking, setChecking] = useState(Boolean(s.youtube_id));
  useEffect(() => { setDisplaySong(s); setChecking(Boolean(s.youtube_id)); }, [s]);

  useEffect(() => {
    if (!s.youtube_id) { onBroken?.(s.id); return; }
    let cancelled = false;
    setChecking(true);
    checkYouTubeVideoBroken(s.youtube_id).then(async (isBroken) => {
      if (cancelled) return;
      if (!isBroken) { setChecking(false); return; }
      const healed = await healSongYoutubeVideo(s);
      if (cancelled) return;
      setChecking(false);
      if (healed) {
        setDisplaySong((current) => ({ ...current, youtube_id: healed.youtube_id, album_art_url: healed.thumbnail ?? current.album_art_url }));
        onHealed?.(s.id, healed);
      } else {
        onBroken?.(s.id);
      }
    });
    return () => { cancelled = true; };
  }, [s.id, s.title, s.artist, s.youtube_id, onHealed, onBroken]);

  const level = songCefrLevel(displaySong);
  const path = `/song/${displaySong.id}`;
  const isPlaceholderUrl = (url?: string | null) =>
    !url || /(^|\/)(default|sddefault|hqdefault|mqdefault|maxresdefault|0)\.jpg(\?|$)/i.test(url) || /placeholder|no[_-]?thumbnail|grey|gray/i.test(url);
  const candidates = [
    displaySong.youtube_id ? `https://img.youtube.com/vi/${displaySong.youtube_id}/0.jpg` : null,
    displaySong.youtube_id ? `https://img.youtube.com/vi/${displaySong.youtube_id}/maxresdefault.jpg` : null,
    displaySong.youtube_id ? `https://img.youtube.com/vi/${displaySong.youtube_id}/hqdefault.jpg` : null,
    displaySong.youtube_id ? `https://img.youtube.com/vi/${displaySong.youtube_id}/mqdefault.jpg` : null,
    isPlaceholderUrl(displaySong.album_art_url) ? null : displaySong.album_art_url,
  ].filter(Boolean) as string[];
  const [idx, setIdx] = useState(0);
  const current = candidates[idx];
  useEffect(() => { setIdx(0); }, [displaySong.youtube_id, displaySong.album_art_url]);
  const goToSong = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigate(path);
  };

  return (
    <Link
      to={path}
      className="group relative z-10 block cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-2xl pointer-events-auto"
      style={{ cursor: "pointer", pointerEvents: "auto" }}
      onClick={goToSong}
      onMouseEnter={() => prefetchSong(s.id)}
      onFocus={() => prefetchSong(s.id)}
      onTouchStart={() => prefetchSong(s.id)}
    >
      <Card className={`glass overflow-hidden cursor-pointer transition-all duration-300 hover:-translate-y-1 ${challenge ? "hover:shadow-neon-yellow ring-1 ring-accent/40" : "hover:shadow-neon-pink"}`}>
        <div className="relative aspect-video overflow-hidden pointer-events-none">
          {current ? (
            <img
              src={current}
              alt={displaySong.title}
              className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
              loading="lazy"
              onLoad={(event) => {
                const img = event.currentTarget;
                if ((img.naturalWidth <= 130 || img.naturalHeight <= 100) && idx < candidates.length - 1) setIdx((i) => i + 1);
              }}
              onError={() => setIdx((i) => i + 1)}
            />
          ) : (
            <div className="w-full h-full relative overflow-hidden bg-gradient-to-br from-secondary via-primary to-accent">
              <div className="absolute inset-0 opacity-45 mix-blend-overlay bg-[radial-gradient(circle_at_20%_20%,hsl(var(--accent))_0%,transparent_55%),radial-gradient(circle_at_80%_70%,hsl(var(--primary))_0%,transparent_55%)]" />
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-5 text-center">
                <span className="text-5xl drop-shadow-[0_0_18px_hsl(var(--primary))]" aria-hidden>🎵</span>
                <span className="text-base font-black text-primary-foreground line-clamp-2 drop-shadow">{displaySong.title}</span>
                <span className="text-[11px] uppercase tracking-wider font-bold text-primary-foreground/85 line-clamp-1">{displaySong.artist}</span>
              </div>
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-white/80 via-transparent to-transparent" />
          <div className="absolute top-3 right-3 flex flex-col items-end gap-1.5">
            <Badge variant={displaySong.genre === "bachata" ? "secondary" : "default"} className={displaySong.genre === "reggaeton" ? "bg-primary text-primary-foreground" : ""}>
              {displaySong.genre}
            </Badge>
            {challenge ? (
              <Badge className="bg-accent/95 text-accent-foreground border border-accent shadow-neon-yellow text-[10px] uppercase tracking-wider font-bold">🚀 Level Up · {level}</Badge>
            ) : (
              <Badge variant="outline" className="bg-background/70 text-[10px] uppercase tracking-wider font-semibold">{level}</Badge>
            )}
          </div>
          <div className="absolute bottom-3 left-3 h-10 w-10 rounded-full bg-primary/90 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-neon-pink">
            <Play className="h-5 w-5 text-background fill-background ml-0.5" />
          </div>
          {checking && (
            <div className="absolute inset-0 flex items-center justify-center bg-background/55 backdrop-blur-sm text-xs font-semibold text-primary">Checking version…</div>
          )}
        </div>
        <div className="p-4">
          <h3 className="font-bold text-lg truncate">{displaySong.title}</h3>
          <p className="text-sm text-muted-foreground">{displaySong.artist}</p>
        </div>
      </Card>
    </Link>
  );
};

const Dashboard = () => {
  const { user } = useAuth();
  const { progress } = useProgress();
  const [songs, setSongs] = useState<Song[]>([]);
  const [history, setHistory] = useState<Song[]>([]);
  const [shuffleNonce] = useState(() => Math.random().toString(36).slice(2));
  const [slang, setSlang] = useState<SlangDictionaryEntry | null>(null);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const navigate = useNavigate();

  const handleSongHealed = useCallback((songId: string, healed: { youtube_id: string; thumbnail: string | null }) => {
    const applyHeal = (song: Song) => song.id === songId
      ? { ...song, youtube_id: healed.youtube_id, album_art_url: healed.thumbnail ?? song.album_art_url }
      : song;
    setSongs((current) => current.map(applyHeal));
    setHistory((current) => current.map(applyHeal));
  }, []);

  const handleSongBroken = useCallback((songId: string) => {
    setSongs((current) => current.filter((song) => song.id !== songId));
    setHistory((current) => current.filter((song) => song.id !== songId));
  }, []);

  // Show onboarding the first time a user lands here — trust the persisted
  // flag on user_progress so it never reappears even after clearing local storage.
  useEffect(() => {
    if (!user) return;
    userProgressRepo.list({ filter: `user = "${user.id}"` }).then((rows) => {
      if (rows[0] && !rows[0].onboarding_completed) setOnboardingOpen(true);
    });
  }, [user]);

  const loadSongs = async () => {
    const { items } = await songsRepo.listPage(1, 240, { sort: '-is_catalog_default,-created' });
    setSongs(items.filter((s) => Boolean(s.youtube_id)));
  };

  const loadHistory = async () => {
    if (!user) { setHistory([]); return; }
    const { items } = await searchHistoryRepo.listPage(1, 6, { filter: `user = "${user.id}"`, sort: '-viewed_at', expand: 'song_id' });
    const rows = items
      .map((r) => (r as unknown as { expand?: { song_id?: Song } }).expand?.song_id)
      .filter((s): s is Song => Boolean(s?.youtube_id));
    setHistory(rows);
  };

  useEffect(() => {
    loadSongs();
    loadHistory();
    slangDictionaryRepo.list({ filter: 'is_urban_slang = true && example_song_title != ""' }).then((rows) => {
      if (rows.length) setSlang(rows[Math.floor(Math.random() * rows.length)]);
    });

    const onGenerated = () => { loadSongs(); loadHistory(); };
    const onVisible = () => { if (document.visibilityState === "visible") { loadSongs(); loadHistory(); } };
    window.addEventListener("song-generated", onGenerated);
    window.addEventListener("focus", onGenerated);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("song-generated", onGenerated);
      window.removeEventListener("focus", onGenerated);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [user]);

  const matchedSong = useMemo(() => {
    if (!slang?.example_song_title) return null;
    const t = slang.example_song_title.toLowerCase();
    const a = (slang.example_song_artist ?? "").toLowerCase();
    return songs.find((s) => s.title.toLowerCase() === t && (!a || s.artist.toLowerCase().includes(a) || a.includes(s.artist.toLowerCase()))) ?? null;
  }, [slang, songs]);

  return (
    <AppLayout>
      <Helmet>
        <title>Ritmo — Learn Spanish with Bachata & Reggaeton</title>
        <meta name="description" content="Pick a Spanish song and sing along to learn the language. Interactive lyrics, translations, pronunciation, and vocabulary drills." />
        <link rel="canonical" href="/" />
        <meta property="og:title" content="Ritmo — Learn Spanish with Bachata & Reggaeton" />
        <meta property="og:url" content="/" />
        <script type="application/ld+json">{JSON.stringify({
          "@context": "https://schema.org", "@type": "WebSite", name: "Ritmo", url: "/",
          description: "Learn Spanish through Bachata and Reggaeton lyrics with interactive translations, pronunciation guides, and vocabulary drills.",
        })}</script>
      </Helmet>
      <OnboardingWizard open={onboardingOpen} onComplete={() => setOnboardingOpen(false)} />
      <SiteTour />
      <section className="mb-10 animate-fade-in">
        <h1 className="text-4xl md:text-5xl font-bold mb-2"><span className="neon-text">Ritmo</span> - the spanish song teacher</h1>
        <p className="text-muted-foreground text-lg">Pick a song, Sing along &amp; Pick up Spanish.</p>
      </section>

      {slang && (
        <Card className="glass mb-8 p-6 shadow-neon-yellow animate-fade-in">
          <div className="flex items-start gap-4">
            <div className="h-12 w-12 rounded-xl bg-accent/20 flex items-center justify-center shrink-0"><Sparkles className="h-6 w-6 text-accent" /></div>
            <div className="flex-1 min-w-0">
              <Badge className="mb-2 bg-accent text-accent-foreground hover:bg-accent">Slang of the Day</Badge>
              <h2 className="text-2xl font-bold mb-1 capitalize">{slang.term}</h2>
              <div className="space-y-1.5 mb-4 text-sm">
                {slang.literal_meaning && <p><span className="text-xs uppercase tracking-wider text-foreground font-semibold mr-2">Literal</span><span className="text-foreground">{slang.literal_meaning}</span></p>}
                <p><span className="text-xs uppercase tracking-wider text-foreground font-semibold mr-2">Meaning</span><span className="text-foreground font-medium">{slang.contextual_meaning}</span></p>
                {slang.english_equivalent && <p><span className="text-xs uppercase tracking-wider text-foreground font-semibold mr-2">English slang</span><span className="text-foreground">{slang.english_equivalent}</span></p>}
                {slang.example_usage && <p><span className="text-xs uppercase tracking-wider text-foreground font-semibold mr-2">Example</span><span className="text-foreground italic">"{slang.example_usage}"</span></p>}
              </div>
              {slang.example_song_title && (
                <div className="border-t border-border/50 pt-3 space-y-2">
                  <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground"><Music2 className="h-3.5 w-3.5" /><span>As heard in</span></div>
                  <button type="button" onClick={() => matchedSong && navigate(`/song/${matchedSong.id}`)} disabled={!matchedSong} className={`group flex items-center gap-2 text-left ${matchedSong ? "cursor-pointer hover:text-primary" : "cursor-default"} transition-colors`}>
                    {matchedSong && <span className="h-7 w-7 rounded-full bg-primary/90 flex items-center justify-center shadow-neon-pink shrink-0 group-hover:scale-110 transition-transform"><Play className="h-3.5 w-3.5 text-background fill-background ml-0.5" /></span>}
                    <span className="font-semibold">{slang.example_song_title}{slang.example_song_artist && <span className="text-muted-foreground font-normal"> · {slang.example_song_artist}</span>}</span>
                  </button>
                  {slang.lyrics_snippet && (
                    <div className="border-l-2 border-primary/60 pl-3 space-y-1">
                      <p className="text-primary font-semibold italic neon-text">"{slang.lyrics_snippet}"</p>
                      {slang.lyrics_snippet_translation && <p className="text-xs text-muted-foreground italic">"{slang.lyrics_snippet_translation}"</p>}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </Card>
      )}

      <SongSearch />

      {(() => {
        const userLevel = progress?.cefr_level ?? "A1";
        const userRank = CEFR_RANK[userLevel] ?? 1;
        const atLevel = songs.filter((s) => songCefrLevel(s) === userLevel);
        const above = songs.filter((s) => (CEFR_RANK[songCefrLevel(s)] ?? 2) > userRank);
        const seed = `${user?.id ?? "guest"}:${userLevel}:${shuffleNonce}`;
        const catalogAt = atLevel.filter((s) => s.is_catalog_default);
        const userAt = atLevel.filter((s) => !s.is_catalog_default);
        const shuffledAt = [...seededShuffle(catalogAt, seed), ...seededShuffle(userAt, seed + ":user")];
        const shuffledAbove = seededShuffle(above, seed + ":above");
        const recommendedFinal = shuffledAt.slice(0, 6);
        const challenging = shuffledAbove.slice(0, 3);

        return (
          <>
            {recommendedFinal.length > 0 && (
              <section className="mb-10">
                <div className="flex items-center gap-2 mb-1"><Flame className="h-5 w-5 text-primary" /><h2 className="text-2xl font-bold">Recommended For Your Level 🔥</h2></div>
                <p className="text-sm text-muted-foreground mb-4">6 songs picked for you · tuned for <span className="font-semibold text-primary">{userLevel}</span> · refresh for a new mix.</p>
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{recommendedFinal.map((s) => <SongCard key={s.id} s={s} onHealed={handleSongHealed} onBroken={handleSongBroken} />)}</div>
              </section>
            )}

            {challenging.length > 0 && (
              <section className="mb-10">
                <div className="flex items-center gap-2 mb-1"><Rocket className="h-5 w-5 text-accent" /><h2 className="text-2xl font-bold">Explore Next Challenges 🚀</h2></div>
                <p className="text-sm text-muted-foreground mb-4">3 stretch picks above <span className="font-semibold">{userLevel}</span> — fully unlocked, dive in whenever you're feeling brave.</p>
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{challenging.map((s) => <SongCard key={s.id} s={s} challenge onHealed={handleSongHealed} onBroken={handleSongBroken} />)}</div>
              </section>
            )}

            {user && (
              <section className="mb-10">
                <div className="flex items-center gap-2 mb-1"><span className="text-xl" aria-hidden>🎧</span><h2 className="text-2xl font-bold">Your Search History</h2></div>
                <p className="text-sm text-muted-foreground mb-4">The last 6 songs you opened — jump right back in.</p>
                {history.length > 0 ? (
                  <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{history.map((s) => <SongCard key={s.id} s={s} onHealed={handleSongHealed} onBroken={handleSongBroken} />)}</div>
                ) : (
                  <Card className="glass p-6 text-sm text-muted-foreground">Nothing here yet — open any song above and it'll show up here for quick access.</Card>
                )}
              </section>
            )}

            {recommendedFinal.length === 0 && challenging.length === 0 && <p className="text-muted-foreground">No songs yet — search above to add the first one.</p>}
          </>
        );
      })()}
    </AppLayout>
  );
};

export default Dashboard;
