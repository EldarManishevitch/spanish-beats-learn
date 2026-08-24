import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "@/lib/api";
import { songsRepo } from "@/data/repositories";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, Search, Sparkles } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { prefetchSong, prefetchByYoutubeId, registerGeneration } from "@/lib/songCache";
import { parseArtistTitle } from "@/lib/cleanTitle";

type Result = { youtube_id: string; title: string; channel: string; thumbnail: string };

// Server shape: GET /api/youtube/search?q= → { results: [{ videoId, title, channel }], fallback }.
// It answers 200 with `error` set when YouTube itself is unreachable, so check the body, not just the status.
type SearchResponse = {
  results?: Array<{ videoId: string; title: string; channel: string }>;
  fallback?: boolean;
  error?: string;
};

type GenerationResult = { songId?: string; pending?: boolean; error?: string };

// Thumbnails are no longer returned by the search endpoint — derive them from the video id.
const thumbnailFor = (videoId: string) => `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

export const SongSearch = () => {
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<Result[]>([]);
  const [generatingId, setGeneratingId] = useState<string | null>(null);

  const search = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (q.trim().length < 2) return;
    setSearching(true);
    setResults([]);
    try {
      const data = await api<SearchResponse>(`/api/youtube/search?q=${encodeURIComponent(q.trim())}`, { method: "GET" });
      if (data?.error) {
        throw new Error(
          data.error === "YOUTUBE_SERVICE_UNAVAILABLE"
            ? "YouTube search is temporarily unavailable. Please try again in a moment."
            : data.error,
        );
      }
      setResults(
        (data?.results ?? []).map((r) => ({
          youtube_id: r.videoId,
          title: r.title,
          channel: r.channel,
          thumbnail: thumbnailFor(r.videoId),
        })),
      );
    } catch (err) {
      console.error(err);
      toast({ title: "Search failed", description: err instanceof Error ? err.message : "Unknown error", variant: "destructive" });
    } finally {
      setSearching(false);
    }
  };

  const pick = async (r: Result) => {
    setGeneratingId(r.youtube_id);
    try {
      // Fast path: song already in DB → navigate immediately.
      const existing = await songsRepo.byYoutubeId(r.youtube_id);
      if (existing?.id) {
        prefetchSong(existing.id);
        navigate(`/song/${existing.id}`);
        return;
      }

      // Optimistic path: navigate to pending page, generate in background.
      const { artist: artistGuess, title: titleGuess } = parseArtistTitle(r.title, r.channel);
      prefetchByYoutubeId(r.youtube_id, {
        title: titleGuess || r.title,
        artist: artistGuess || r.channel,
        thumbnail: r.thumbnail,
      });
      // Never let this promise reject: it is cached (songCache) and raced below,
      // so failures have to surface as a resolved `{ error }` value instead.
      const generation: Promise<GenerationResult> = api<GenerationResult>("/api/lyrics/generate", {
        body: { youtubeId: r.youtube_id, title: r.title, channel: r.channel },
      })
        .then((data) => {
          if (data?.error) return { error: data.error };
          if (data?.songId) {
            // Notify any list views (e.g. Dashboard "Last Searched") to refetch.
            window.dispatchEvent(new CustomEvent("song-generated", { detail: { song_id: data.songId } }));
          }
          return { songId: data?.songId, pending: data?.pending };
        })
        .catch((err) => ({ error: err instanceof Error ? err.message : "Unknown error" }));
      registerGeneration(r.youtube_id, generation);

      // Optimistic routing: the backend now returns { songId, pending: true }
      // almost immediately (it inserts the song row, then continues lyrics +
      // AI in the background). Navigate straight to /song/:id as soon as we
      // have an id — the page renders progressively via realtime. Only fall
      // back to /song/pending/:youtubeId if the response stalls or errors
      // before producing an id.
      const settled = await Promise.race([
        generation,
        new Promise<GenerationResult>((resolve) => setTimeout(() => resolve({}), 8000)),
      ]);
      if (settled?.songId) {
        prefetchSong(settled.songId);
        navigate(`/song/${settled.songId}`);
      } else if (settled?.error) {
        toast({ title: "Generation failed", description: String(settled.error), variant: "destructive" });
      } else {
        navigate(`/song/pending/${r.youtube_id}`);
      }
    } catch (err) {
      console.error(err);
      toast({ title: "Generation failed", description: err instanceof Error ? err.message : "Unknown error", variant: "destructive" });
    } finally {
      setGeneratingId(null);
    }
  };

  return (
    <Card id="tour-search" className="glass p-5 mb-8 rounded-2xl">
      <div className="flex items-center gap-2 mb-3">
        <Sparkles className="h-5 w-5 text-primary" />
        <h2 className="text-xl font-bold text-foreground">Add a New Song</h2>
      </div>
      <p className="text-sm text-muted-foreground mb-4">
        Search YouTube for a Spanish track. We'll auto-generate lyrics, translations, and chorus markings.
      </p>
      <form onSubmit={search} className="flex gap-2 items-stretch">
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="e.g. Shakira Hips Don't Lie"
          className="bg-white ritmo-border text-foreground placeholder:text-muted-foreground h-11"
        />
        <Button type="submit" disabled={searching || q.trim().length < 2} aria-label="Search YouTube for a Spanish song" className="bg-primary text-primary-foreground hover:bg-primary/90 shadow-soft h-11 w-11 p-0 shrink-0">
          {searching ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
        </Button>
      </form>

      {results.length > 0 && (
        <div className="mt-4 space-y-2 max-h-96 overflow-y-auto">
          {results.map((r) => (
            <div key={r.youtube_id} className="flex gap-3 items-center p-2 rounded-lg hover:bg-primary/5 transition-colors">
              <img src={r.thumbnail} alt="" className="h-14 w-20 object-cover rounded-md shrink-0" loading="lazy" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{r.title}</p>
                <p className="text-xs text-muted-foreground truncate">{r.channel}</p>
              </div>
              <Button
                size="sm"
                variant="secondary"
                disabled={generatingId !== null}
                onClick={() => pick(r)}
              >
                {generatingId === r.youtube_id ? (
                  <><Loader2 className="h-3 w-3 mr-1 animate-spin" />Generating…</>
                ) : (
                  <>Add <Badge variant="outline" className="ml-1">AI</Badge></>
                )}
              </Button>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
};
