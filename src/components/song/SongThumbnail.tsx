import { useState } from 'react';
import { Music } from 'lucide-react';
import type { Song } from '@/data/types';

/**
 * YouTube quirk: i.ytimg.com returns a valid HTTP 200 blank 120x90
 * placeholder instead of a 404 for a missing thumbnail, so a plain
 * `onError` handler never fires. Checking `naturalWidth === 120` catches it.
 */
export default function SongThumbnail({ song, className }: { song: Pick<Song, 'album_art_url' | 'youtube_id' | 'title'>; className?: string }) {
  const [broken, setBroken] = useState(false);
  const src = song.album_art_url || (song.youtube_id ? `https://i.ytimg.com/vi/${song.youtube_id}/hqdefault.jpg` : null);

  if (!src || broken) {
    return (
      <div className={`flex items-center justify-center bg-muted ${className ?? ''}`}>
        <Music className="h-6 w-6 text-muted-foreground" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={song.title}
      className={className}
      onError={() => setBroken(true)}
      onLoad={(e) => {
        const img = e.currentTarget;
        if (img.naturalWidth === 120 && img.naturalHeight === 90) setBroken(true);
      }}
    />
  );
}
