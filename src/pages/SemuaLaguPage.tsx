import React, {useMemo, useState} from 'react';
import {ArrowUpDown, Play, Shuffle} from 'lucide-react';
import {useLibrary} from '../context/LibraryContext';
import {usePlayer} from '../context/PlayerContext';
import {Track} from '../types/music';
import {formatDuration} from '../utils/catalog';
import {TrackRow} from '../components/TrackRow';

type SortKey = 'default' | 'popular' | 'title' | 'artist' | 'album' | 'duration';

interface SemuaLaguPageProps {
  onSelectArtist: (artist: string) => void;
  onSelectAlbum: (album: string) => void;
  onAddToPlaylist: (track: Track) => void;
}

export const SemuaLaguPage: React.FC<SemuaLaguPageProps> = ({
  onSelectArtist,
  onSelectAlbum,
  onAddToPlaylist,
}) => {
  const {tracks} = useLibrary();
  const {playTrack} = usePlayer();
  const [sortBy, setSortBy] = useState<SortKey>('default');
  const [filterGenre, setFilterGenre] = useState<string>('Semua');

  const genres = useMemo(() => {
    return ['Semua', ...Array.from(new Set(tracks.map((t) => t.genre)))];
  }, [tracks]);

  const sortedTracks = useMemo(() => {
    const base =
      filterGenre === 'Semua' ? [...tracks] : tracks.filter((t) => t.genre === filterGenre);
    if (sortBy === 'popular') {
      return base.sort((a, b) => (b.playCount ?? 0) - (a.playCount ?? 0));
    }
    if (sortBy === 'title') {
      return base.sort((a, b) => a.title.localeCompare(b.title, 'id'));
    }
    if (sortBy === 'artist') {
      return base.sort((a, b) => a.artist.localeCompare(b.artist, 'id'));
    }
    if (sortBy === 'album') {
      return base.sort((a, b) => a.album.localeCompare(b.album, 'id'));
    }
    if (sortBy === 'duration') {
      return base.sort((a, b) => b.duration - a.duration);
    }
    return base;
  }, [tracks, sortBy, filterGenre]);

  const totalDuration = useMemo(
    () => sortedTracks.reduce((acc, t) => acc + t.duration, 0),
    [sortedTracks],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">Semua Lagu</h1>
          <p className="mt-1 text-sm text-zinc-400 font-mono-tabular">
            {sortedTracks.length} lagu · Total durasi {formatDuration(totalDuration)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={sortedTracks.length === 0}
            onClick={() => playTrack(sortedTracks[0], sortedTracks)}
            className="inline-flex items-center gap-2 rounded-lg bg-violet-600 hover:bg-violet-500 px-4 py-2 min-h-[38px] text-xs font-medium text-white disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play size={14} fill="currentColor" />
            <span>Putar Semua</span>
          </button>
          <button
            type="button"
            disabled={sortedTracks.length === 0}
            onClick={() => {
              const shuffled = [...sortedTracks].sort(() => Math.random() - 0.5);
              playTrack(shuffled[0], shuffled);
            }}
            className="inline-flex items-center gap-2 rounded-lg border border-white/[0.1] bg-white/[0.03] px-4 py-2 min-h-[38px] text-xs font-medium text-zinc-200 hover:bg-white/[0.07] disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Shuffle size={14} />
            <span>Putar Acak</span>
          </button>
        </div>
      </div>

      {/* Hairline Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-y border-white/[0.07] py-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {genres.map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setFilterGenre(g)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                filterGenre === g
                  ? 'bg-white/[0.1] text-white'
                  : 'text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200'
              }`}
            >
              {g}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <ArrowUpDown size={14} className="text-zinc-500" />
          <label htmlFor="sort-songs" className="text-xs text-zinc-400">
            Urutkan:
          </label>
          <select
            id="sort-songs"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            className="rounded-lg border border-white/[0.1] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs text-zinc-200 focus:border-violet-500 focus:outline-none"
          >
            <option value="default">Urutan Katalog</option>
            <option value="popular">Paling Sering Diputar</option>
            <option value="title">Judul (A-Z)</option>
            <option value="artist">Artis (A-Z)</option>
            <option value="album">Album (A-Z)</option>
            <option value="duration">Durasi Terpanjang</option>
          </select>
        </div>
      </div>

      {sortedTracks.length === 0 ? (
        <div className="py-14 text-center text-sm text-zinc-400">
          Belum ada lagu di katalog. Silakan unggah lagu melalui menu Login Admin.
        </div>
      ) : (
        <div className="divide-y divide-white/[0.05]">
          {sortedTracks.map((track, idx) => (
            <TrackRow
              key={track.id}
              track={track}
              index={idx}
              contextList={sortedTracks}
              onAddToPlaylist={onAddToPlaylist}
              onNavigateArtist={onSelectArtist}
              onNavigateAlbum={onSelectAlbum}
            />
          ))}
        </div>
      )}
    </div>
  );
};
