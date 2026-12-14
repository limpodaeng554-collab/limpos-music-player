import React, {useMemo} from 'react';
import {ArrowLeft, ListEnd, Play} from 'lucide-react';
import {useLibrary} from '../context/LibraryContext';
import {usePlayer} from '../context/PlayerContext';
import {Track} from '../types/music';
import {formatDuration} from '../utils/catalog';
import {ArtworkImage} from '../components/ArtworkImage';
import {TrackRow} from '../components/TrackRow';

interface AlbumPageProps {
  selectedAlbum?: string;
  onSelectAlbum: (album?: string) => void;
  onSelectArtist: (artist: string) => void;
  onAddToPlaylist: (track: Track) => void;
}

export const AlbumPage: React.FC<AlbumPageProps> = ({
  selectedAlbum,
  onSelectAlbum,
  onSelectArtist,
  onAddToPlaylist,
}) => {
  const {tracks} = useLibrary();
  const {playTrack, addToQueue} = usePlayer();

  const albums = useMemo(() => {
    const map = new Map<
      string,
      {name: string; artist: string; cover: string; year?: number; tracks: Track[]}
    >();
    tracks.forEach((t) => {
      const existing = map.get(t.album);
      if (existing) {
        existing.tracks.push(t);
      } else {
        map.set(t.album, {
          name: t.album,
          artist: t.artist,
          cover: t.cover,
          year: t.year,
          tracks: [t],
        });
      }
    });
    return Array.from(map.values());
  }, [tracks]);

  const activeAlbum = selectedAlbum
    ? albums.find((a) => a.name === selectedAlbum)
    : undefined;

  if (activeAlbum) {
    const totalDur = activeAlbum.tracks.reduce((sum, t) => sum + t.duration, 0);
    return (
      <div className="space-y-6">
        <button
          type="button"
          onClick={() => onSelectAlbum(undefined)}
          className="inline-flex items-center gap-2 text-xs font-medium text-zinc-400 hover:text-white transition-colors cursor-pointer"
        >
          <ArrowLeft size={15} />
          <span>Kembali ke Daftar Album</span>
        </button>

        <div className="flex flex-col sm:flex-row items-start sm:items-end gap-6 rounded-2xl border border-white/[0.08] bg-[var(--bg-surface)] p-6">
          <ArtworkImage
            src={activeAlbum.cover}
            alt={activeAlbum.name}
            className="h-40 w-40 shrink-0 rounded-xl border border-white/10"
            iconSize={44}
          />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-violet-400">Album</p>
            <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-white">
              {activeAlbum.name}
            </h1>
            <p className="mt-2 text-sm text-zinc-400">
              <button
                type="button"
                onClick={() => onSelectArtist(activeAlbum.artist)}
                className="text-zinc-200 hover:underline cursor-pointer"
              >
                {activeAlbum.artist}
              </button>
              {activeAlbum.year ? ` · ${activeAlbum.year}` : ''} ·{' '}
              <span className="font-mono-tabular">
                {activeAlbum.tracks.length} lagu · {formatDuration(totalDur)}
              </span>
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => playTrack(activeAlbum.tracks[0], activeAlbum.tracks)}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:opacity-95 cursor-pointer"
              >
                <Play size={14} fill="currentColor" />
                <span>Putar Album</span>
              </button>
              <button
                type="button"
                onClick={() => activeAlbum.tracks.forEach((t) => addToQueue(t))}
                className="inline-flex items-center gap-2 rounded-xl border border-white/12 bg-white/[0.04] px-4 py-2.5 text-xs font-medium text-zinc-200 hover:bg-white/[0.08] cursor-pointer"
              >
                <ListEnd size={14} />
                <span>Tambah Semua ke Antrean</span>
              </button>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-white/[0.08] bg-[var(--bg-surface)] p-2 sm:p-3 space-y-0.5">
          {activeAlbum.tracks.map((track, idx) => (
            <TrackRow
              key={track.id}
              track={track}
              index={idx}
              contextList={activeAlbum.tracks}
              onAddToPlaylist={onAddToPlaylist}
              onNavigateArtist={onSelectArtist}
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">Album</h1>
        <p className="mt-1 text-sm text-zinc-400">
          Pilih album untuk melihat daftar lagu dan memutar seluruh rilisannya.
        </p>
      </div>

      {albums.length === 0 ? (
        <div className="rounded-2xl border border-white/[0.08] bg-[var(--bg-surface)] px-6 py-12 text-center text-sm text-zinc-400">
          Belum ada album di katalog. Album akan muncul otomatis setelah lagu diunggah.
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
          {albums.map((album) => {
            const totalDur = album.tracks.reduce((sum, t) => sum + t.duration, 0);
            return (
              <div
                key={album.name}
                className="group rounded-2xl border border-white/[0.08] bg-[var(--bg-surface)] p-3.5 hover:border-violet-500/40 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => onSelectAlbum(album.name)}
                  className="relative aspect-square w-full overflow-hidden rounded-xl cursor-pointer"
                >
                  <ArtworkImage
                    src={album.cover}
                    alt={album.name}
                    className="h-full w-full transition-transform duration-300 group-hover:scale-[1.03]"
                    iconSize={36}
                  />
                </button>
                <button
                  type="button"
                  onClick={() => onSelectAlbum(album.name)}
                  className="mt-3 block w-full truncate text-left font-display text-sm font-semibold text-white hover:text-violet-300 cursor-pointer"
                >
                  {album.name}
                </button>
                <p className="mt-0.5 truncate text-xs text-zinc-400">{album.artist}</p>
                <p className="mt-1 text-[11px] text-zinc-500 font-mono-tabular">
                  {album.tracks.length} lagu · {formatDuration(totalDur)}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
