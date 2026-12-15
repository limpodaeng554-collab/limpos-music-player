import React, {useMemo} from 'react';
import {ArrowLeft, Play} from 'lucide-react';
import {useLibrary} from '../context/LibraryContext';
import {usePlayer} from '../context/PlayerContext';
import {Track} from '../types/music';
import {ArtworkImage} from '../components/ArtworkImage';
import {TrackRow} from '../components/TrackRow';

interface ArtisPageProps {
  selectedArtist?: string;
  onSelectArtist: (artist?: string) => void;
  onSelectAlbum: (album: string) => void;
  onAddToPlaylist: (track: Track) => void;
}

export const ArtisPage: React.FC<ArtisPageProps> = ({
  selectedArtist,
  onSelectArtist,
  onSelectAlbum,
  onAddToPlaylist,
}) => {
  const {tracks} = useLibrary();
  const {playTrack} = usePlayer();

  const artists = useMemo(() => {
    const map = new Map<
      string,
      {name: string; cover: string; genres: Set<string>; albums: Set<string>; tracks: Track[]}
    >();
    tracks.forEach((t) => {
      const existing = map.get(t.artist);
      if (existing) {
        existing.genres.add(t.genre);
        existing.albums.add(t.album);
        existing.tracks.push(t);
      } else {
        map.set(t.artist, {
          name: t.artist,
          cover: t.cover,
          genres: new Set([t.genre]),
          albums: new Set([t.album]),
          tracks: [t],
        });
      }
    });
    return Array.from(map.values());
  }, [tracks]);

  const activeArtist = selectedArtist
    ? artists.find((a) => a.name === selectedArtist)
    : undefined;

  if (activeArtist) {
    return (
      <div className="space-y-6">
        <button
          type="button"
          onClick={() => onSelectArtist(undefined)}
          className="inline-flex items-center gap-2 text-xs font-medium text-zinc-400 hover:text-white transition-colors cursor-pointer"
        >
          <ArrowLeft size={15} />
          <span>Kembali ke Daftar Artis</span>
        </button>

        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6 pb-6 border-b border-white/[0.07]">
          <ArtworkImage
            src={activeArtist.cover}
            alt={activeArtist.name}
            className="h-28 w-28 sm:h-32 sm:w-32 shrink-0 rounded-full border border-white/10"
            iconSize={40}
          />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-violet-400">Profil Artis</p>
            <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-white">
              {activeArtist.name}
            </h1>
            <p className="mt-2 text-sm text-zinc-400">
              {Array.from(activeArtist.genres).join(', ')} ·{' '}
              <span className="font-mono-tabular">
                {activeArtist.albums.size} album · {activeArtist.tracks.length} lagu
              </span>
            </p>
            <button
              type="button"
              onClick={() => playTrack(activeArtist.tracks[0], activeArtist.tracks)}
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-violet-600 hover:bg-violet-500 px-5 py-2.5 text-xs font-medium text-white transition-colors cursor-pointer"
            >
              <Play size={14} fill="currentColor" />
              <span>Putar Semua Lagu Artis</span>
            </button>
          </div>
        </div>

        <div className="divide-y divide-white/[0.05]">
          {activeArtist.tracks.map((track, idx) => (
            <TrackRow
              key={track.id}
              track={track}
              index={idx}
              contextList={activeArtist.tracks}
              onAddToPlaylist={onAddToPlaylist}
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
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">Artis</h1>
        <p className="mt-1 text-sm text-zinc-400">
          Musisi, komposer, dan kolektif karya di dalam perpustakaan musik bersama.
        </p>
      </div>

      {artists.length === 0 ? (
        <div className="border-t border-white/[0.07] py-12 text-center text-sm text-zinc-400">
          Belum ada artis di katalog. Daftar artis akan muncul setelah lagu diunggah.
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5">
          {artists.map((artist) => (
            <button
              key={artist.name}
              type="button"
              onClick={() => onSelectArtist(artist.name)}
              className="group flex flex-col items-center rounded-xl p-4 text-center hover:bg-white/[0.03] transition-colors cursor-pointer"
            >
              <ArtworkImage
                src={artist.cover}
                alt={artist.name}
                className="h-28 w-28 rounded-full border border-white/[0.08] transition-transform duration-300 group-hover:scale-[1.04]"
                iconSize={32}
              />
              <p className="mt-3.5 w-full truncate font-display text-base font-semibold text-white">
                {artist.name}
              </p>
              <p className="mt-0.5 w-full truncate text-xs text-zinc-400">
                {Array.from(artist.genres).join(' / ')}
              </p>
              <p className="mt-0.5 text-[11px] text-zinc-500 font-mono-tabular">
                {artist.tracks.length} lagu · {artist.albums.size} album
              </p>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
