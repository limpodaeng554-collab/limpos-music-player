import React, {useMemo} from 'react';
import {ArrowLeft, Music2, Play} from 'lucide-react';
import {useLibrary} from '../context/LibraryContext';
import {usePlayer} from '../context/PlayerContext';
import {Track} from '../types/music';
import {formatDuration} from '../utils/catalog';
import {TrackRow} from '../components/TrackRow';

interface GenrePageProps {
  selectedGenre?: string;
  onSelectGenre: (genre?: string) => void;
  onSelectArtist: (artist: string) => void;
  onSelectAlbum: (album: string) => void;
  onAddToPlaylist: (track: Track) => void;
}

export const GenrePage: React.FC<GenrePageProps> = ({
  selectedGenre,
  onSelectGenre,
  onSelectArtist,
  onSelectAlbum,
  onAddToPlaylist,
}) => {
  const {tracks} = useLibrary();
  const {playTrack} = usePlayer();

  const genres = useMemo(() => {
    const map = new Map<string, Track[]>();
    tracks.forEach((t) => {
      const list = map.get(t.genre) || [];
      list.push(t);
      map.set(t.genre, list);
    });
    return Array.from(map.entries()).map(([name, list]) => ({
      name,
      tracks: list,
      totalDuration: list.reduce((sum, t) => sum + t.duration, 0),
    }));
  }, [tracks]);

  const activeGenre = selectedGenre
    ? genres.find((g) => g.name === selectedGenre)
    : undefined;

  if (activeGenre) {
    return (
      <div className="space-y-6">
        <button
          type="button"
          onClick={() => onSelectGenre(undefined)}
          className="inline-flex items-center gap-2 text-xs font-medium text-zinc-400 hover:text-white transition-colors cursor-pointer"
        >
          <ArrowLeft size={15} />
          <span>Kembali ke Daftar Genre</span>
        </button>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-white/[0.07]">
          <div>
            <p className="text-xs font-medium text-violet-400">Genre Musik</p>
            <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-white">
              {activeGenre.name}
            </h1>
            <p className="mt-1 text-sm text-zinc-400 font-mono-tabular">
              {activeGenre.tracks.length} lagu · {formatDuration(activeGenre.totalDuration)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => playTrack(activeGenre.tracks[0], activeGenre.tracks)}
            className="inline-flex items-center gap-2 rounded-lg bg-violet-600 hover:bg-violet-500 px-5 py-2.5 text-xs font-medium text-white transition-colors cursor-pointer self-start sm:self-auto"
          >
            <Play size={14} fill="currentColor" />
            <span>Putar Genre Ini</span>
          </button>
        </div>

        <div className="divide-y divide-white/[0.05]">
          {activeGenre.tracks.map((track, idx) => (
            <TrackRow
              key={track.id}
              track={track}
              index={idx}
              contextList={activeGenre.tracks}
              onAddToPlaylist={onAddToPlaylist}
              onNavigateArtist={onSelectArtist}
              onNavigateAlbum={onSelectAlbum}
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">Genre</h1>
        <p className="mt-1 text-sm text-zinc-400">
          Eksplorasi katalog berdasarkan kategori aliran musik dan suasana.
        </p>
      </div>

      {genres.length === 0 ? (
        <div className="border-t border-white/[0.07] py-12 text-center text-sm text-zinc-400">
          Belum ada genre di katalog. Kategori genre akan muncul setelah lagu diunggah.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {genres.map((g) => (
            <button
              key={g.name}
              type="button"
              onClick={() => onSelectGenre(g.name)}
              className="flex items-center justify-between gap-4 rounded-xl border border-white/[0.07] bg-[var(--bg-surface)] p-4 text-left hover:border-white/[0.16] transition-colors cursor-pointer"
            >
              <div className="min-w-0">
                <h2 className="font-display text-base font-semibold text-white truncate">{g.name}</h2>
                <p className="mt-0.5 text-xs text-zinc-400 font-mono-tabular">
                  {g.tracks.length} lagu · {formatDuration(g.totalDuration)}
                </p>
              </div>
              <div className="h-10 w-10 shrink-0 rounded-lg bg-white/[0.04] flex items-center justify-center text-violet-400">
                <Music2 size={18} />
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
