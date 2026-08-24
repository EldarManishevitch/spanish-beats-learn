import { useEffect, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Search, Loader2 } from 'lucide-react';
import { AppLayout } from '@/components/AppLayout';
import { songsRepo } from '@/data/repositories';
import { CEFR_LEVELS, songCefrLevel } from '@/lib/cefr';
import { genreLabel, genreColor, isSongReady } from '@/lib/genres';
import SongThumbnail from '@/components/song/SongThumbnail';
import { Link } from 'react-router-dom';
import type { Song, CefrLevel } from '@/data/types';

// Level filter derives from CEFR_LEVELS (single source of truth) instead of
// a hardcoded array duplicating it.
const LEVELS: Array<'All' | CefrLevel> = ['All', ...CEFR_LEVELS];

export default function Catalog() {
  const [songs, setSongs] = useState<Song[]>([]);
  const [loading, setLoading] = useState(true);
  const [level, setLevel] = useState<'All' | CefrLevel>('All');
  const [query, setQuery] = useState('');

  useEffect(() => {
    songsRepo.catalogDefaults().then(setSongs).finally(() => setLoading(false));
  }, []);

  const filtered = songs.filter((s) => {
    if (!isSongReady(s)) return false;
    if (level !== 'All' && songCefrLevel(s) !== level) return false;
    if (query && !`${s.title} ${s.artist}`.toLowerCase().includes(query.toLowerCase())) return false;
    return true;
  });

  return (
    <AppLayout>
    <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 pb-24">
      <Helmet>
        <title>Song catalog — Ritmo</title>
        <meta name="description" content="Browse the full Ritmo song catalog by CEFR level and genre." />
      </Helmet>

      <h1 className="text-2xl sm:text-3xl font-bold text-foreground mb-4">Catalog</h1>

      <div className="relative mb-4">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search songs or artists..."
          className="w-full pl-9 pr-3 py-2 rounded-lg border border-border bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
        />
      </div>

      <div className="flex gap-2 overflow-x-auto pb-2 mb-4">
        {LEVELS.map((l) => (
          <button
            key={l}
            onClick={() => setLevel(l)}
            className={`flex-shrink-0 text-xs font-semibold px-3 py-1.5 rounded-full transition-colors ${level === l ? 'bg-primary text-white' : 'bg-muted text-foreground'}`}
          >
            {l}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {filtered.map((song) => {
            const gc = genreColor(song.genre);
            return (
              <Link key={song.id} to={`/song/${song.id}`} className="overflow-hidden rounded-[10px] border border-border bg-muted transition-shadow hover:shadow-md">
                <div className="relative aspect-video">
                  <SongThumbnail song={song} className="w-full h-full object-cover" />
                  <span className="absolute top-1.5 right-1.5 text-[10px] font-bold px-1.5 py-0.5 rounded bg-white/90 text-foreground">{songCefrLevel(song)}</span>
                </div>
                <div className="p-2">
                  <p className="font-medium text-sm leading-tight text-foreground truncate">{song.title}</p>
                  <p className="text-xs text-muted-foreground truncate">{song.artist}</p>
                  {song.genre && <span className={`inline-block mt-1 text-[10px] font-medium px-1.5 py-0.5 rounded-full text-white ${gc.solid}`}>{genreLabel(song.genre)}</span>}
                </div>
              </Link>
            );
          })}
          {!filtered.length && <p className="col-span-full text-center text-sm text-muted-foreground py-12">No songs match.</p>}
        </div>
      )}
    </div>
    </AppLayout>
  );
}
