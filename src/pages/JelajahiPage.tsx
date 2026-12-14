import React, {useMemo, useState} from 'react';
import {Play, Search, X} from 'lucide-react';
import {useLibrary} from '../context/LibraryContext';
import {usePlayer} from '../context/PlayerContext';
import {Track} from '../types/music';
import {ArtworkImage} from '../components/ArtworkImage';
import {TrackRow} from '../components/TrackRow';

interface JelajahiPageProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSelectArtist: (artist: string) => void;
  onSelectAlbum: (album: string) => void;
  onSelectGenre: (genre: string) => void;
  onAddToPlaylist: (track: Track) => void;
}

export const JelajahiPage: React.FC<JelajahiPageProps> = ({
  searchQuery,
  onSearchChange,
  onSelectArtist,
  onSelectAlbum,
  onSelectGenre,
  onAddToPlaylist,
}) => {
  const {tracks, catalog, trackMap} = useLibrary();
  const {playTrack} = usePlayer();
  const [activeGenre, setActiveGenre] = useState<string>('Semua');

  const genres = useMemo(() => {
    const set = new Set<string>();
    tracks.forEach((t) => set.add(t.genre));
    return ['Semua', ...Array.from(set)];
  }, [tracks]);

  const filteredTracks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tracks.filter((t) => {
      const matchesGenre = activeGenre === 'Semua' || t.genre === activeGenre;
      if (!matchesGenre) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        t.album.toLowerCase().includes(q) ||
        t.genre.toLowerCase().includes(q)
      );
    });
  }, [tracks, searchQuery, activeGenre]);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">Jelajahi Musik</h1>
        <p className="mt-1 text-sm text-zinc-400">
          Cari lagu berdasarkan judul, artis, album, atau telusuri berdasarkan genre.
        </p>
      </div>

      {/* Search & Genre Segmented Filter */}
      <div className="space-y-4">
        <div className="relative max-w-xl">
          <Search
            size={17}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Cari judul lagu, nama artis, album, atau genre..."
            aria-label="Cari di katalog musik"
            className="w-full rounded-xl border border-white/10 bg-[var(--bg-surface)] py-3 pl-10 pr-10 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-violet-500 focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-zinc-400 hover:text-white cursor-pointer"
              aria-label="Hapus pencarian"
            >
              <X size={15} />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {genres.map((genre) => (
            <button
              key={genre}
              type="button"
              onClick={() => setActiveGenre(genre)}
              className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeGenre === genre
                  ? 'bg-violet-600 text-white'
                  : 'border border-white/[0.08] bg-[var(--bg-surface)] text-zinc-300 hover:bg-white/[0.06]'
              }`}
            >
              {genre}
            </button>
          ))}
        </div>
      </div>

      {/* Results */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-display text-lg font-semibold text-white">
            {searchQuery.trim()
              ? `Hasil Pencarian (${filteredTracks.length})`
              : activeGenre === 'Semua'
                ? 'Semua Koleksi Katalog'
                : `Genre: ${activeGenre} (${filteredTracks.length})`}
          </h2>
          {filteredTracks.length > 0 && (
            <button
              type="button"
              onClick={() => playTrack(filteredTracks[0], filteredTracks)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-violet-500 transition-colors cursor-pointer"
            >
              <Play size={13} fill="currentColor" />
              <span>Putar Hasil</span>
            </button>
          )}
        </div>

        {filteredTracks.length === 0 ? (
          <div className="rounded-2xl border border-white/[0.08] bg-[var(--bg-surface)] px-6 py-12 text-center">
            <p className="text-sm font-medium text-zinc-200">Tidak ada lagu yang cocok</p>
            <p className="mt-1 text-xs text-zinc-400">
              Coba kata kunci lain atau ubah pilihan filter genre di atas.
            </p>
            <button
              type="button"
              onClick={() => {
                onSearchChange('');
                setActiveGenre('Semua');
              }}
              className="mt-4 rounded-lg border border-white/10 px-4 py-2 text-xs font-medium text-zinc-200 hover:bg-white/[0.06] cursor-pointer"
            >
              Tampilkan Semua Lagu
            </button>
          </div>
        ) : (
          <div className="rounded-2xl border border-white/[0.08] bg-[var(--bg-surface)] p-2 sm:p-3 space-y-0.5">
            {filteredTracks.map((track, idx) => (
              <TrackRow
                key={track.id}
                track={track}
                index={idx}
                contextList={filteredTracks}
                onAddToPlaylist={onAddToPlaylist}
                onNavigateArtist={onSelectArtist}
                onNavigateAlbum={onSelectAlbum}
              />
            ))}
          </div>
        )}
      </section>

      {/* Genre Shortcut Cards */}
      {!searchQuery.trim() &&
        catalog &&
        (catalog.recommendedPlaylists.length > 0 || genres.length > 1) && (
        <section>
          <h2 className="font-display text-lg font-semibold text-white mb-4">
            Kurasi Suasana &amp; Genre
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {catalog.recommendedPlaylists.map((rec) => {
              const recTracks = rec.trackIds
                .map((id) => trackMap.get(id))
                .filter((t): t is Track => Boolean(t));
              return (
                <button
                  key={rec.id}
                  type="button"
                  onClick={() => recTracks.length > 0 && playTrack(recTracks[0], recTracks)}
                  className="flex items-center gap-3.5 rounded-xl border border-white/[0.08] bg-[var(--bg-surface)] p-3.5 text-left hover:border-blue-500/40 transition-colors cursor-pointer"
                >
                  <ArtworkImage
                    src={rec.cover}
                    alt={rec.title}
                    className="h-14 w-14 shrink-0 rounded-lg"
                    iconSize={20}
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-white">{rec.title}</p>
                    <p className="mt-0.5 line-clamp-2 text-xs text-zinc-400">{rec.description}</p>
                  </div>
                </button>
              );
            })}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {genres
              .filter((g) => g !== 'Semua')
              .map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => onSelectGenre(g)}
                  className="rounded-lg border border-white/[0.08] bg-white/[0.02] px-3 py-1.5 text-xs text-zinc-300 hover:border-violet-500/40 hover:text-white transition-colors cursor-pointer"
                >
                  Buka Halaman Genre: {g}
                </button>
              ))}
          </div>
        </section>
      )}
    </div>
  );
};
