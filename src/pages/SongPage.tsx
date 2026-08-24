import { useEffect, useMemo, useState } from "react";
import { Helmet } from "react-helmet-async";
import { Link, useParams } from "react-router-dom";
import { pb } from "@/integrations/pocketbase/client";
import { savedWordsRepo, practiceFlagsRepo, searchHistoryRepo } from "@/data/repositories";
import { AppLayout } from "@/components/AppLayout";
import { SectionedSongPlayer } from "@/components/SectionedSongPlayer";
import { ChorusQuiz } from "@/components/ChorusQuiz";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowLeft, BookOpen, Music, Trophy, AlertCircle } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { getCachedSong, prefetchSong } from "@/lib/songCache";
import type { Song as SongRecord, LyricLine, SavedWord, PracticeFlag } from "@/data/types";
// Streaks are only updated on quiz completion (see ChorusQuiz), not on song view.

type Song = SongRecord;
type Line = LyricLine;
type Vocab = SavedWord;
type Flag = PracticeFlag;

type QuizSection = "chorus" | "verse_1" | "verse_2" | "full";

const SongPage = () => {
  const { id } = useParams();
  const { user } = useAuth();
  const cached = id ? getCachedSong(id) : undefined;
  const [song, setSong] = useState<Song | null>(cached?.song ?? null);
  const [lines, setLines] = useState<Line[]>(cached?.lines ?? []);
  const [vocab, setVocab] = useState<Vocab[]>([]);
  const [flags, setFlags] = useState<Flag[]>([]);
  const [tab, setTab] = useState<string>("lyrics");
  const [quizSection, setQuizSection] = useState<QuizSection>("full");
  const [lastEventAt, setLastEventAt] = useState<number>(() => Date.now());
  const [isGenerating, setIsGenerating] = useState<boolean>(true);

  const loadVocab = async () => {
    if (!user || !id) return;
    const v = await savedWordsRepo.list({ filter: `source_song = "${id}" && user = "${user.id}"` });
    setVocab(v);
    const f = await practiceFlagsRepo.list({ filter: `user = "${user.id}" && song_id = "${id}"` });
    setFlags(f);
  };

  useEffect(() => {
    if (!id) return;
    const c = getCachedSong(id);
    if (c?.song) { setSong(c.song); setLines(c.lines ?? []); }
    else if (c?.promise) {
      c.promise.then(() => {
        const u = getCachedSong(id);
        if (u?.song) { setSong(u.song); setLines(u.lines ?? []); }
      });
    } else {
      prefetchSong(id);
      const u = getCachedSong(id);
      u?.promise?.then(() => {
        const f = getCachedSong(id);
        if (f?.song) { setSong(f.song); setLines(f.lines ?? []); }
      });
    }
    loadVocab();
    if (user && id) {
      searchHistoryRepo.list({ filter: `user = "${user.id}" && song_id = "${id}"` }).then((existing) => {
        if (existing[0]) return searchHistoryRepo.update(existing[0].id, { viewed_at: new Date().toISOString() });
        return searchHistoryRepo.create({ user: user.id, song_id: id, song_title: song?.title ?? '', viewed_at: new Date().toISOString() } as never);
      }).catch((err) => console.error("search history upsert failed", err));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, user]);

  // Realtime: PocketBase's native subscribe replaces the old Supabase
  // postgres_changes channel — same effect (lines stream in as the
  // background pipeline writes them), no separate channel setup needed.
  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    const unsubs: Array<() => void> = [];

    pb.collection("songs").subscribe<Song>(id, (e) => {
      if (cancelled) return;
      setSong((prev) => ({ ...(prev ?? e.record), ...e.record }));
      setLastEventAt(Date.now());
    }).then((unsub) => unsubs.push(unsub));

    pb.collection("lyric_lines").subscribe<Line>("*", (e) => {
      if (cancelled) return;
      if (e.record.song_id !== id) return;
      if (e.action === "delete") {
        setLines((prev) => prev.filter((l) => l.id !== e.record.id));
        return;
      }
      setLines((prev) => {
        const exists = prev.some((l) => l.id === e.record.id);
        const next = exists ? prev.map((l) => (l.id === e.record.id ? { ...l, ...e.record } : l)) : [...prev, e.record];
        return next.sort((a, b) => a.line_index - b.line_index);
      });
      setLastEventAt(Date.now());
    }).then((unsub) => unsubs.push(unsub));

    return () => { cancelled = true; unsubs.forEach((u) => u()); };
  }, [id]);

  useEffect(() => {
    const QUIET_MS = 4000;
    const hasContent = Boolean(song?.title) && lines.length > 0 && lines.every((l) => l.english_translation);
    const tick = () => {
      const idleFor = Date.now() - lastEventAt;
      setIsGenerating(!(hasContent && idleFor > QUIET_MS));
    };
    tick();
    const t = window.setInterval(tick, 1000);
    return () => window.clearInterval(t);
  }, [song?.title, lines, lastEventAt]);

  const displaySong: Song = song ?? ({ id: id ?? "", title: "", artist: "", genre: undefined, youtube_id: undefined, album_art_url: undefined } as unknown as Song);
  const headerReady = Boolean(song);
  const flaggedSet = new Set(flags.map((f) => f.word));

  const { progress, statusMessage } = useMemo(() => {
    if (!isGenerating) return { progress: 100, statusMessage: "Ready" };
    if (!song?.title) return { progress: 10, statusMessage: "Searching YouTube..." };
    const total = lines.length;
    const translated = lines.filter((l) => l.english_translation).length;
    if (total === 0) return { progress: 30, statusMessage: "Fetching lyrics..." };
    const ratio = translated / total;
    if (ratio < 1) return { progress: Math.round(30 + ratio * 45), statusMessage: "AI generating English translation & phonetics..." };
    return { progress: 90, statusMessage: "Saving..." };
  }, [isGenerating, song?.title, lines]);

  const [showProgress, setShowProgress] = useState(true);
  useEffect(() => {
    if (progress === 100) {
      const t = window.setTimeout(() => setShowProgress(false), 600);
      return () => window.clearTimeout(t);
    }
    setShowProgress(true);
  }, [progress]);

  return (
    <AppLayout>
      <Helmet>
        <title>{headerReady ? `${displaySong.title} by ${displaySong.artist} — Lyrics & translation | Ritmo` : "Loading song — Ritmo"}</title>
        {headerReady && (
          <>
            <meta name="description" content={`Spanish lyrics, English translation and pronunciation for ${displaySong.title} by ${displaySong.artist}. Learn Spanish while singing along.`} />
            <meta property="og:title" content={`${displaySong.title} — ${displaySong.artist}`} />
            <meta property="og:description" content={`Spanish lyrics, English translation and pronunciation for ${displaySong.title} by ${displaySong.artist}.`} />
            <meta property="og:type" content="music.song" />
            {displaySong.album_art_url && <meta property="og:image" content={displaySong.album_art_url} />}
            <script type="application/ld+json">{JSON.stringify({
              "@context": "https://schema.org", "@type": "MusicComposition", name: displaySong.title, composer: displaySong.artist, inLanguage: "es",
              description: `Spanish lyrics with English translation and pronunciation for ${displaySong.title} by ${displaySong.artist}.`,
            })}</script>
          </>
        )}
      </Helmet>

      <Link to="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-4"><ArrowLeft className="h-4 w-4" /> Back</Link>

      <header className="flex flex-col sm:flex-row gap-4 items-start sm:items-end mb-6 animate-fade-in">
        {displaySong.album_art_url ? (
          <img src={displaySong.album_art_url} alt={displaySong.title || "Song artwork"} className="h-24 w-24 rounded-xl object-cover shadow-neon-pink" />
        ) : (
          <Skeleton className="h-24 w-24 rounded-xl bg-primary/10" />
        )}
        <div className="space-y-2">
          {displaySong.genre ? (
            <Badge className={displaySong.genre === "reggaeton" ? "bg-primary text-primary-foreground mb-2" : "mb-2"} variant={displaySong.genre === "bachata" ? "secondary" : "default"}>{displaySong.genre}</Badge>
          ) : <Skeleton className="h-5 w-20 bg-primary/10" />}
          {displaySong.title ? <h1 className="text-3xl md:text-4xl font-bold neon-text transition-opacity duration-300">{displaySong.title}</h1> : <Skeleton className="h-9 w-64 bg-primary/10" />}
          {displaySong.artist ? <p className="text-lg text-muted-foreground transition-opacity duration-300">{displaySong.artist}</p> : <Skeleton className="h-5 w-40 bg-primary/10" />}
        </div>
      </header>

      {showProgress && (
        <div role="status" aria-live="polite" className={`w-full flex flex-col gap-1.5 mb-6 mt-2 transition-opacity duration-500 ${progress === 100 ? "opacity-0 animate-fade-out" : "opacity-100"}`}>
          <div className="flex justify-between text-sm font-medium text-[#D96B43] mb-1"><span>{statusMessage}</span><span className="font-mono tabular-nums">{progress}%</span></div>
          <div className="w-full h-2.5 bg-[#2C2A29]/10 rounded-full overflow-hidden border border-[#2C2A29]/20 shadow-inner">
            <div className="bg-gradient-to-r from-[#D96B43] to-[#2C2A29] h-full rounded-full transition-all duration-500 ease-out" style={{ width: `${progress}%` }} />
          </div>
        </div>
      )}

      <Tabs value={tab} onValueChange={(v) => { setTab(v); if (v === "vocab") loadVocab(); }} className="space-y-6">
        <TabsList className="glass">
          <TabsTrigger value="lyrics" className="data-[state=active]:bg-primary/20 data-[state=active]:text-primary"><Music className="h-4 w-4 mr-2" /> Lyrics</TabsTrigger>
          <TabsTrigger value="vocab" className="data-[state=active]:bg-primary/20 data-[state=active]:text-primary"><BookOpen className="h-4 w-4 mr-2" /> Vocab {flaggedSet.size > 0 && <Badge className="ml-2 h-5 bg-destructive">{flaggedSet.size}</Badge>}</TabsTrigger>
          <TabsTrigger value="quiz" className="data-[state=active]:bg-primary/20 data-[state=active]:text-primary"><Trophy className="h-4 w-4 mr-2" /> Quiz</TabsTrigger>
        </TabsList>

        <TabsContent value="lyrics">
          <h2 className="sr-only">Lyrics with translation</h2>
          <SectionedSongPlayer youtubeId={displaySong.youtube_id} songTitle={displaySong.title} songArtist={displaySong.artist} lines={lines} songId={displaySong.id} onPracticeQuiz={(sectionId) => { setQuizSection(sectionId); setTab("quiz"); }} />
        </TabsContent>

        <TabsContent value="vocab">
          <h2 className="sr-only">Vocabulary saved from this song</h2>
          {vocab.length === 0 && flags.length === 0 ? (
            <Card className="glass p-8 text-center"><BookOpen className="h-10 w-10 mx-auto text-muted-foreground mb-3" /><p className="text-muted-foreground">Click words in the lyrics to save them here.</p></Card>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {vocab.map((v) => {
                const flagged = flaggedSet.has(v.word);
                return (
                  <Card key={v.word} className={`glass p-4 ${flagged ? "ring-2 ring-destructive/50 pulse-flag" : ""}`}>
                    <div className="flex items-start justify-between gap-2">
                      <div><h3 className="font-bold capitalize text-lg">{v.word}</h3><p className="text-primary">{v.english_meaning}</p></div>
                      <div className="flex flex-col gap-1 items-end">
                        {v.is_slang && <Badge className="bg-accent text-accent-foreground">slang</Badge>}
                        {flagged && <Badge variant="destructive" className="gap-1"><AlertCircle className="h-3 w-3" />practice</Badge>}
                      </div>
                    </div>
                  </Card>
                );
              })}
              {flags.filter((f) => !vocab.find((v) => v.word === f.word)).map((f) => (
                <Card key={f.word} className="glass p-4 ring-2 ring-destructive/50 pulse-flag">
                  <div className="flex items-start justify-between"><h3 className="font-bold capitalize text-lg">{f.word}</h3><Badge variant="destructive" className="gap-1"><AlertCircle className="h-3 w-3" />needs practice</Badge></div>
                  <p className="text-xs text-muted-foreground mt-2">Missed {f.miss_count}× in quiz</p>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="quiz">
          <h2 className="sr-only">Section quiz</h2>
          <ChorusQuiz songId={displaySong.id} lines={lines} songTitle={displaySong.title} songArtist={displaySong.artist} sectionId={quizSection} />
        </TabsContent>
      </Tabs>
    </AppLayout>
  );
};

export default SongPage;
