import React, {useState} from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Heart,
  ListMusic,
  Loader2,
  Pause,
  Play,
  RefreshCw,
  Repeat,
  Repeat1,
  Share2,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {useLibrary} from '../context/LibraryContext';
import {usePlayer} from '../context/PlayerContext';
import {formatDuration, formatPlayCount} from '../utils/catalog';
import {ArtworkImage} from './ArtworkImage';

interface PlayerBarProps {
  onNavigateArtist: (artist: string) => void;
  onNavigateAlbum: (album: string) => void;
}

export const PlayerBar: React.FC<PlayerBarProps> = ({
  onNavigateArtist,
  onNavigateAlbum,
}) => {
  const {
    currentTrack,
    queue,
    isPlaying,
    isBuffering,
    currentTime,
    duration,
    volume,
    isMuted,
    isShuffle,
    repeatMode,
    audioError,
    isQueueOpen,
    setIsQueueOpen,
    togglePlay,
    nextTrack,
    prevTrack,
    seek,
    setVolume,
    toggleMute,
    toggleShuffle,
    cycleRepeat,
    retryCurrentTrack,
    clearAudioError,
  } = usePlayer();
  const {favoriteIds, firestoreTrackIds, trackMap, toggleFavoriteTrack, openShareTrack} =
    useLibrary();
  const [mobileExpanded, setMobileExpanded] = useState(false);

  const liveCurrentTrack = currentTrack
    ? trackMap.get(currentTrack.id) || currentTrack
    : null;
  const isCurrentUploaded = currentTrack ? firestoreTrackIds.has(currentTrack.id) : false;
  const currentPlayCount = liveCurrentTrack?.playCount ?? 0;

  const isLiked = currentTrack ? favoriteIds.has(currentTrack.id) : false;
  const effectiveDuration = duration > 0 ? duration : currentTrack?.duration || 0;
  const progressPercent =
    effectiveDuration > 0 ? Math.min(100, (currentTime / effectiveDuration) * 100) : 0;

  return (
    <>
      {/* Audio Error Toast Banner above player */}
      {audioError && (
        <div
          role="alert"
          className="fixed bottom-28 lg:bottom-24 left-4 right-4 lg:left-auto lg:right-6 lg:max-w-md z-40 rounded-xl border border-rose-500/35 bg-[#191015]/95 backdrop-blur-md p-3.5 text-xs text-rose-100 shadow-2xl"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle size={16} className="shrink-0 text-rose-400 mt-0.5" />
            <div className="flex-1 min-w-0">
              <p className="font-medium text-rose-200">{audioError}</p>
              <div className="mt-2.5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={retryCurrentTrack}
                  className="inline-flex items-center gap-1 rounded-lg bg-rose-600/80 px-2.5 py-1 text-xs font-medium text-white hover:bg-rose-500 cursor-pointer"
                >
                  <RefreshCw size={12} />
                  <span>Coba Lagi</span>
                </button>
                {queue.length > 1 && (
                  <button
                    type="button"
                    onClick={nextTrack}
                    className="rounded-lg border border-white/15 px-2.5 py-1 text-xs font-medium text-zinc-200 hover:bg-white/10 cursor-pointer"
                  >
                    Lagu Berikutnya
                  </button>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={clearAudioError}
              className="p-1 text-zinc-400 hover:text-white cursor-pointer"
              aria-label="Tutup peringatan audio"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      {/* Mobile Full Now Playing Sheet */}
      {mobileExpanded && currentTrack && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-[#09090B] px-6 py-6 text-zinc-100 lg:hidden overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Pemutar Layar Penuh"
        >
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setMobileExpanded(false)}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-300 hover:bg-white/5 cursor-pointer"
              aria-label="Perkecil pemutar"
            >
              <ChevronDown size={22} />
            </button>
            <span className="text-xs font-medium text-zinc-400 truncate max-w-[200px]">
              {currentTrack.album}
            </span>
            <button
              type="button"
              onClick={() => {
                setMobileExpanded(false);
                setIsQueueOpen(true);
              }}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-300 hover:bg-white/5 cursor-pointer"
              aria-label="Buka antrean"
            >
              <ListMusic size={20} />
            </button>
          </div>

          <div className="my-auto flex flex-col items-center py-6">
            <div className="w-full max-w-[300px] aspect-square overflow-hidden rounded-2xl border border-white/10 shadow-2xl">
              <ArtworkImage
                src={currentTrack.cover}
                alt={currentTrack.title}
                className="h-full w-full"
                iconSize={56}
              />
            </div>

            <div className="mt-7 w-full flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h2 className="font-display text-xl font-bold text-white truncate">
                  {currentTrack.title}
                </h2>
                <p className="mt-1 text-sm text-zinc-400 truncate">
                  {currentTrack.artist} · {currentTrack.genre}
                  {isCurrentUploaded && (
                    <>
                      {' '}
                      ·{' '}
                      <span className="font-mono-tabular text-violet-300">
                        {formatPlayCount(currentPlayCount)}
                      </span>
                    </>
                  )}
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => openShareTrack(currentTrack)}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-violet-300 cursor-pointer"
                  aria-label="Bagikan lagu"
                >
                  <Share2 size={20} />
                </button>
                <button
                  type="button"
                  onClick={() => void toggleFavoriteTrack(currentTrack.id)}
                  className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl cursor-pointer ${
                    isLiked ? 'text-violet-400' : 'text-zinc-400'
                  }`}
                  aria-label={isLiked ? 'Hapus dari favorit' : 'Tambahkan ke favorit'}
                >
                  <Heart size={22} fill={isLiked ? 'currentColor' : 'none'} />
                </button>
              </div>
            </div>

            {/* Seek Slider */}
            <div className="mt-6 w-full">
              <input
                type="range"
                min={0}
                max={effectiveDuration || 100}
                step={0.5}
                value={Math.min(currentTime, effectiveDuration || 100)}
                onChange={(e) => seek(Number(e.target.value))}
                aria-label="Posisi lagu"
                className="w-full accent-violet-500 h-1.5 rounded-lg bg-white/15 cursor-pointer"
              />
              <div className="mt-2 flex items-center justify-between font-mono-tabular text-xs text-zinc-400">
                <span>{formatDuration(currentTime)}</span>
                <span>{formatDuration(effectiveDuration)}</span>
              </div>
            </div>

            {/* Transport Controls */}
            <div className="mt-6 flex w-full items-center justify-between">
              <button
                type="button"
                onClick={toggleShuffle}
                className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl cursor-pointer ${
                  isShuffle ? 'text-violet-400' : 'text-zinc-400'
                }`}
                aria-label="Acak lagu"
              >
                <Shuffle size={20} />
              </button>
              <button
                type="button"
                onClick={prevTrack}
                className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl text-zinc-100 cursor-pointer"
                aria-label="Lagu sebelumnya"
              >
                <SkipBack size={26} fill="currentColor" />
              </button>
              <button
                type="button"
                onClick={togglePlay}
                className="h-16 w-16 flex items-center justify-center rounded-full bg-white text-zinc-950 shadow-lg hover:bg-zinc-200 transition-colors cursor-pointer"
                aria-label={isPlaying ? 'Jeda' : 'Putar'}
              >
                {isBuffering ? (
                  <Loader2 size={26} className="animate-spin" />
                ) : isPlaying ? (
                  <Pause size={26} fill="currentColor" />
                ) : (
                  <Play size={26} fill="currentColor" className="ml-0.5" />
                )}
              </button>
              <button
                type="button"
                onClick={nextTrack}
                className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl text-zinc-100 cursor-pointer"
                aria-label="Lagu berikutnya"
              >
                <SkipForward size={26} fill="currentColor" />
              </button>
              <button
                type="button"
                onClick={cycleRepeat}
                className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl cursor-pointer ${
                  repeatMode !== 'off' ? 'text-blue-400' : 'text-zinc-400'
                }`}
                aria-label="Mode ulang"
              >
                {repeatMode === 'one' ? <Repeat1 size={20} /> : <Repeat size={20} />}
              </button>
            </div>

            {/* Volume */}
            <div className="mt-7 flex w-full items-center gap-3">
              <button
                type="button"
                onClick={toggleMute}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center text-zinc-400 cursor-pointer"
                aria-label={isMuted ? 'Bunyikan suara' : 'Bisukan suara'}
              >
                {isMuted || volume === 0 ? <VolumeX size={18} /> : <Volume2 size={18} />}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={isMuted ? 0 : volume}
                onChange={(e) => setVolume(Number(e.target.value))}
                aria-label="Volume suara"
                className="flex-1 accent-blue-500 h-1.5 rounded-lg bg-white/15 cursor-pointer"
              />
            </div>
          </div>
        </div>
      )}

      {/* Docked Player Bar */}
      <footer
        aria-label="Pemutar Audio"
        className="fixed bottom-[56px] lg:bottom-0 left-0 right-0 z-30 border-t border-white/[0.08] bg-[var(--bg-canvas)]/95 backdrop-blur-xl"
      >
        {/* Top slim progress indicator on mobile */}
        <div className="h-[2px] w-full bg-white/[0.06] lg:hidden">
          <div
            className="h-full bg-violet-500 transition-[width] duration-150"
            style={{width: `${progressPercent}%`}}
          />
        </div>

        {/* Mobile Compact Bar */}
        <div className="flex lg:hidden items-center justify-between gap-2 px-3 py-1.5">
          {currentTrack ? (
            <>
              <button
                type="button"
                onClick={() => setMobileExpanded(true)}
                className="flex min-w-0 flex-1 items-center gap-2.5 text-left cursor-pointer"
              >
                <ArtworkImage
                  src={currentTrack.cover}
                  alt={currentTrack.title}
                  className="h-10 w-10 shrink-0 rounded-lg"
                  iconSize={18}
                />
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-zinc-100">
                    {currentTrack.title}
                  </p>
                  <p className="truncate text-[11px] text-zinc-400">{currentTrack.artist}</p>
                </div>
              </button>
              <div className="flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => void toggleFavoriteTrack(currentTrack.id)}
                  className={`min-h-[44px] min-w-[40px] flex items-center justify-center cursor-pointer ${
                    isLiked ? 'text-violet-400' : 'text-zinc-400'
                  }`}
                  aria-label="Favorit"
                >
                  <Heart size={17} fill={isLiked ? 'currentColor' : 'none'} />
                </button>
                <button
                  type="button"
                  onClick={togglePlay}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full text-white cursor-pointer"
                  aria-label={isPlaying ? 'Jeda' : 'Putar'}
                >
                  {isBuffering ? (
                    <Loader2 size={20} className="animate-spin text-violet-400" />
                  ) : isPlaying ? (
                    <Pause size={20} fill="currentColor" />
                  ) : (
                    <Play size={20} fill="currentColor" className="ml-0.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={nextTrack}
                  className="min-h-[44px] min-w-[40px] flex items-center justify-center text-zinc-300 cursor-pointer"
                  aria-label="Berikutnya"
                >
                  <SkipForward size={18} />
                </button>
                <button
                  type="button"
                  onClick={() => setMobileExpanded(true)}
                  className="min-h-[44px] min-w-[36px] flex items-center justify-center text-zinc-400 cursor-pointer"
                  aria-label="Perluas pemutar"
                >
                  <ChevronUp size={18} />
                </button>
              </div>
            </>
          ) : (
            <div className="flex w-full items-center justify-between py-1.5 px-1 text-xs text-zinc-400">
              <span>Pilih lagu dari katalog untuk mulai memutar.</span>
              <button
                type="button"
                onClick={() => setIsQueueOpen(true)}
                className="inline-flex items-center gap-1 text-zinc-300 font-medium cursor-pointer"
              >
                <ListMusic size={15} />
                <span>Antrean</span>
              </button>
            </div>
          )}
        </div>

        {/* Desktop Full Persistent Player */}
        <div className="hidden lg:grid grid-cols-[minmax(220px,1fr)_minmax(380px,1.5fr)_minmax(200px,1fr)] items-center gap-6 px-6 py-3">
          {/* Left: Track Info */}
          <div className="flex items-center gap-3.5 min-w-0">
            {currentTrack ? (
              <>
                <ArtworkImage
                  src={currentTrack.cover}
                  alt={currentTrack.title}
                  className="h-12 w-12 shrink-0 rounded-lg border border-white/10"
                  iconSize={20}
                />
                <div className="min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => onNavigateAlbum(currentTrack.album)}
                    className="block max-w-full truncate text-left text-sm font-semibold text-zinc-100 hover:underline cursor-pointer"
                  >
                    {currentTrack.title}
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigateArtist(currentTrack.artist)}
                    className="block max-w-full truncate text-left text-xs text-zinc-400 hover:text-zinc-200 hover:underline cursor-pointer"
                  >
                    {currentTrack.artist}
                    {isCurrentUploaded && (
                      <span className="ml-1.5 font-mono-tabular text-zinc-500">
                        · {formatPlayCount(currentPlayCount)}
                      </span>
                    )}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => void toggleFavoriteTrack(currentTrack.id)}
                  className={`p-2 rounded-lg transition-colors cursor-pointer ${
                    isLiked ? 'text-violet-400' : 'text-zinc-500 hover:text-zinc-200'
                  }`}
                  aria-label={isLiked ? 'Hapus dari favorit' : 'Tambahkan ke favorit'}
                  title={isLiked ? 'Hapus dari Favorit' : 'Tambahkan ke Favorit'}
                >
                  <Heart size={17} fill={isLiked ? 'currentColor' : 'none'} />
                </button>
                <button
                  type="button"
                  onClick={() => openShareTrack(currentTrack)}
                  className="p-2 rounded-lg text-zinc-500 hover:text-violet-300 transition-colors cursor-pointer"
                  aria-label={`Bagikan ${currentTrack.title}`}
                  title="Bagikan Lagu"
                >
                  <Share2 size={17} />
                </button>
              </>
            ) : (
              <div className="flex items-center gap-3 text-xs text-zinc-500">
                <div className="h-12 w-12 rounded-lg border border-white/[0.06] bg-white/[0.02] flex items-center justify-center">
                  <Play size={16} className="text-zinc-600" />
                </div>
                <span>Belum ada lagu diputar</span>
              </div>
            )}
          </div>

          {/* Center: Controls & Seek */}
          <div className="flex flex-col items-center gap-1.5">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={toggleShuffle}
                className={`p-2 rounded-lg transition-colors cursor-pointer ${
                  isShuffle
                    ? 'text-violet-400 bg-violet-500/10'
                    : 'text-zinc-400 hover:text-zinc-100'
                }`}
                aria-label="Acak lagu (S)"
                title="Acak Lagu (S)"
              >
                <Shuffle size={16} />
              </button>

              <button
                type="button"
                onClick={prevTrack}
                disabled={!currentTrack}
                className="p-2 text-zinc-200 hover:text-white disabled:opacity-35 transition-colors cursor-pointer"
                aria-label="Lagu sebelumnya (Shift + Panah Kiri)"
                title="Lagu Sebelumnya"
              >
                <SkipBack size={18} fill="currentColor" />
              </button>

              <button
                type="button"
                onClick={togglePlay}
                disabled={!currentTrack}
                className="h-9 w-9 flex items-center justify-center rounded-full bg-white text-zinc-950 hover:bg-zinc-200 disabled:opacity-35 transition-colors cursor-pointer"
                aria-label={isPlaying ? 'Jeda (Spasi)' : 'Putar (Spasi)'}
                title={isPlaying ? 'Jeda (Spasi)' : 'Putar (Spasi)'}
              >
                {isBuffering ? (
                  <Loader2 size={17} className="animate-spin" />
                ) : isPlaying ? (
                  <Pause size={17} fill="currentColor" />
                ) : (
                  <Play size={17} fill="currentColor" className="ml-0.5" />
                )}
              </button>

              <button
                type="button"
                onClick={nextTrack}
                disabled={!currentTrack}
                className="p-2 text-zinc-200 hover:text-white disabled:opacity-35 transition-colors cursor-pointer"
                aria-label="Lagu berikutnya (Shift + Panah Kanan)"
                title="Lagu Berikutnya"
              >
                <SkipForward size={18} fill="currentColor" />
              </button>

              <button
                type="button"
                onClick={cycleRepeat}
                className={`p-2 rounded-lg transition-colors cursor-pointer ${
                  repeatMode !== 'off'
                    ? 'text-blue-400 bg-blue-500/10'
                    : 'text-zinc-400 hover:text-zinc-100'
                }`}
                aria-label="Mode ulang (R)"
                title={
                  repeatMode === 'one'
                    ? 'Ulangi Satu Lagu (R)'
                    : repeatMode === 'all'
                      ? 'Ulangi Semua (R)'
                      : 'Mode Ulang Mati (R)'
                }
              >
                {repeatMode === 'one' ? <Repeat1 size={16} /> : <Repeat size={16} />}
              </button>
            </div>

            <div className="flex w-full max-w-xl items-center gap-2.5">
              <span className="w-10 text-right font-mono-tabular text-[11px] text-zinc-400">
                {formatDuration(currentTime)}
              </span>
              <input
                type="range"
                min={0}
                max={effectiveDuration || 100}
                step={0.25}
                value={Math.min(currentTime, effectiveDuration || 100)}
                disabled={!currentTrack}
                onChange={(e) => seek(Number(e.target.value))}
                aria-label="Progress pemutaran"
                className="flex-1 h-1.5 rounded-full accent-violet-500 bg-white/15 disabled:opacity-40 cursor-pointer"
              />
              <span className="w-10 font-mono-tabular text-[11px] text-zinc-400">
                {formatDuration(effectiveDuration)}
              </span>
            </div>
          </div>

          {/* Right: Volume & Queue */}
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={toggleMute}
              className="p-2 text-zinc-400 hover:text-zinc-100 transition-colors cursor-pointer"
              aria-label={isMuted ? 'Bunyikan suara (M)' : 'Bisukan suara (M)'}
              title={isMuted ? 'Bunyikan (M)' : 'Bisukan (M)'}
            >
              {isMuted || volume === 0 ? <VolumeX size={18} /> : <Volume2 size={18} />}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={isMuted ? 0 : volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              aria-label="Pengatur volume"
              className="w-24 h-1.5 rounded-full accent-blue-500 bg-white/15 cursor-pointer"
            />
            <button
              type="button"
              onClick={() => setIsQueueOpen(!isQueueOpen)}
              className={`ml-2 inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isQueueOpen
                  ? 'border-violet-500/40 bg-violet-500/15 text-violet-300'
                  : 'border-white/10 bg-white/[0.03] text-zinc-300 hover:bg-white/[0.07]'
              }`}
              aria-label="Antrean lagu"
            >
              <ListMusic size={15} />
              <span>Antrean ({queue.length})</span>
            </button>
          </div>
        </div>
      </footer>
    </>
  );
};
