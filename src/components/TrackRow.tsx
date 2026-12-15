import React from 'react';
import {Headphones, Heart, ListEnd, ListPlus, Pause, Play, Share2} from 'lucide-react';
import {useLibrary} from '../context/LibraryContext';
import {usePlayer} from '../context/PlayerContext';
import {Track} from '../types/music';
import {formatDuration, formatPlayCount} from '../utils/catalog';
import {ArtworkImage} from './ArtworkImage';

interface TrackRowProps {
  track: Track;
  index: number;
  contextList: Track[];
  onAddToPlaylist: (track: Track) => void;
  onNavigateArtist?: (artist: string) => void;
  onNavigateAlbum?: (album: string) => void;
  extraActions?: React.ReactNode;
}

export const TrackRow: React.FC<TrackRowProps> = ({
  track,
  index,
  contextList,
  onAddToPlaylist,
  onNavigateArtist,
  onNavigateAlbum,
  extraActions,
}) => {
  const {currentTrack, isPlaying, playTrack, togglePlay, addToQueue} = usePlayer();
  const {favoriteIds, firestoreTrackIds, toggleFavoriteTrack, openShareTrack} = useLibrary();

  const isCurrent = currentTrack?.id === track.id;
  const isLiked = favoriteIds.has(track.id);
  const isUploadedTrack = firestoreTrackIds.has(track.id);
  const playCount = track.playCount ?? 0;

  const handlePlayToggle = () => {
    if (isCurrent) {
      togglePlay();
    } else {
      playTrack(track, contextList);
    }
  };

  return (
    <div
      className={`group flex items-center gap-3 sm:gap-4 rounded-lg px-2.5 sm:px-3 py-2.5 transition-colors ${
        isCurrent
          ? 'bg-white/[0.06]'
          : 'hover:bg-white/[0.03]'
      }`}
    >
      <div className="w-6 shrink-0 text-center font-mono-tabular text-xs text-zinc-500">
        {isCurrent && isPlaying ? (
          <span className="text-violet-400 font-semibold" aria-label="Sedang diputar">
            ▶
          </span>
        ) : (
          <span>{index + 1}</span>
        )}
      </div>

      <button
        type="button"
        onClick={handlePlayToggle}
        className="relative h-10 w-10 sm:h-11 sm:w-11 shrink-0 overflow-hidden rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 cursor-pointer"
        aria-label={isCurrent && isPlaying ? `Jeda ${track.title}` : `Putar ${track.title}`}
      >
        <ArtworkImage src={track.cover} alt={track.title} className="h-full w-full" iconSize={16} />
        <div
          className={`absolute inset-0 flex items-center justify-center bg-black/55 transition-opacity ${
            isCurrent ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
          }`}
        >
          {isCurrent && isPlaying ? (
            <Pause size={15} className="text-white" fill="currentColor" />
          ) : (
            <Play size={15} className="text-white ml-0.5" fill="currentColor" />
          )}
        </div>
      </button>

      <div className="min-w-0 flex-1">
        <button
          type="button"
          onClick={handlePlayToggle}
          className={`block max-w-full truncate text-left text-sm font-medium transition-colors cursor-pointer ${
            isCurrent ? 'text-violet-300' : 'text-zinc-100 hover:text-white'
          }`}
        >
          {track.title}
        </button>
        <div className="mt-0.5 flex items-center gap-1.5 text-xs text-zinc-400 truncate">
          {onNavigateArtist ? (
            <button
              type="button"
              onClick={() => onNavigateArtist(track.artist)}
              className="hover:text-zinc-200 hover:underline truncate cursor-pointer"
            >
              {track.artist}
            </button>
          ) : (
            <span className="truncate">{track.artist}</span>
          )}
          <span aria-hidden="true" className="text-zinc-600">·</span>
          {onNavigateAlbum ? (
            <button
              type="button"
              onClick={() => onNavigateAlbum(track.album)}
              className="hidden sm:inline hover:text-zinc-200 hover:underline truncate cursor-pointer"
            >
              {track.album}
            </button>
          ) : (
            <span className="hidden sm:inline truncate">{track.album}</span>
          )}
          <span className="hidden md:inline text-zinc-600" aria-hidden="true">
            ·
          </span>
          <span className="hidden md:inline truncate text-zinc-500">{track.genre}</span>
          {isUploadedTrack && (
            <>
              <span className="md:hidden text-zinc-600" aria-hidden="true">
                ·
              </span>
              <span className="md:hidden inline-flex items-center gap-1 text-zinc-400 font-mono-tabular shrink-0">
                <Headphones size={11} className="text-zinc-500" />
                {playCount.toLocaleString('id-ID')}x
              </span>
            </>
          )}
        </div>
      </div>

      <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
        {isUploadedTrack && (
          <span
            className="hidden md:inline-flex items-center gap-1.5 mr-3 font-mono-tabular text-xs text-zinc-400 whitespace-nowrap"
            title={formatPlayCount(playCount)}
          >
            <Headphones size={12} className="text-zinc-500 shrink-0" />
            <span>{formatPlayCount(playCount)}</span>
          </span>
        )}
        {extraActions}

        <button
          type="button"
          onClick={() => void toggleFavoriteTrack(track.id)}
          className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg transition-colors cursor-pointer ${
            isLiked
              ? 'text-violet-400 hover:text-violet-300'
              : 'text-zinc-500 lg:opacity-45 lg:group-hover:opacity-100 lg:focus-visible:opacity-100 hover:text-zinc-200'
          }`}
          aria-label={isLiked ? `Hapus ${track.title} dari favorit` : `Tambahkan ${track.title} ke favorit`}
          title={isLiked ? 'Hapus dari Favorit' : 'Tambahkan ke Favorit'}
        >
          <Heart size={15} fill={isLiked ? 'currentColor' : 'none'} />
        </button>

        <button
          type="button"
          onClick={() => addToQueue(track)}
          className="hidden sm:flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-zinc-500 lg:opacity-45 lg:group-hover:opacity-100 lg:focus-visible:opacity-100 hover:text-zinc-200 transition-all cursor-pointer"
          aria-label={`Tambah ${track.title} ke antrean`}
          title="Tambah ke Antrean"
        >
          <ListEnd size={15} />
        </button>

        <button
          type="button"
          onClick={() => onAddToPlaylist(track)}
          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-zinc-500 lg:opacity-45 lg:group-hover:opacity-100 lg:focus-visible:opacity-100 hover:text-zinc-200 transition-all cursor-pointer"
          aria-label={`Simpan ${track.title} ke playlist`}
          title="Simpan ke Playlist"
        >
          <ListPlus size={15} />
        </button>

        <button
          type="button"
          onClick={() => openShareTrack(track)}
          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-zinc-500 lg:opacity-45 lg:group-hover:opacity-100 lg:focus-visible:opacity-100 hover:text-zinc-200 transition-all cursor-pointer"
          aria-label={`Bagikan lagu ${track.title}`}
          title="Bagikan Lagu"
        >
          <Share2 size={15} />
        </button>

        <span className="w-11 text-right font-mono-tabular text-xs text-zinc-500">
          {formatDuration(track.duration)}
        </span>
      </div>
    </div>
  );
};
