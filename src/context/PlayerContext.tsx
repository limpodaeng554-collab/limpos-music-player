import React, {createContext, useCallback, useContext, useEffect, useRef, useState} from 'react';
import {RepeatMode, Track} from '../types/music';
import {resolveAssetUrl} from '../utils/catalog';
import {useLibrary} from './LibraryContext';

interface PlayerContextValue {
  currentTrack: Track | null;
  queue: Track[];
  currentIndex: number;
  isPlaying: boolean;
  isBuffering: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  isShuffle: boolean;
  repeatMode: RepeatMode;
  audioError: string | null;
  isQueueOpen: boolean;
  setIsQueueOpen: (open: boolean) => void;

  playTrack: (track: Track, contextList?: Track[]) => void;
  cueTrack: (track: Track, contextList?: Track[]) => void;
  playQueueAt: (index: number) => void;
  togglePlay: () => void;
  nextTrack: () => void;
  prevTrack: () => void;
  seek: (seconds: number) => void;
  setVolume: (vol: number) => void;
  toggleMute: () => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  addToQueue: (track: Track) => void;
  playNextInQueue: (track: Track) => void;
  removeFromQueue: (index: number) => void;
  moveQueueItem: (fromIndex: number, toIndex: number) => void;
  clearQueue: () => void;
  retryCurrentTrack: () => void;
  clearAudioError: () => void;
}

const PlayerContext = createContext<PlayerContextValue | null>(null);

export const PlayerProvider: React.FC<{
  children: React.ReactNode;
  onFocusSearch?: () => void;
}> = ({children, onFocusSearch}) => {
  const {settings, siteBranding, updateAppSettings, recordTrackPlay, showToast} = useLibrary();

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [queue, setQueue] = useState<Track[]>([]);
  const [currentIndex, setCurrentIndex] = useState<number>(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(settings.volume);
  const [isMuted, setIsMuted] = useState(false);
  const [isShuffle, setIsShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('off');
  const [audioError, setAudioError] = useState<string | null>(null);
  const [isQueueOpen, setIsQueueOpen] = useState(false);

  // Keep refs synced for event listeners without recreating audio element
  const queueRef = useRef(queue);
  queueRef.current = queue;
  const currentIndexRef = useRef(currentIndex);
  currentIndexRef.current = currentIndex;
  const isShuffleRef = useRef(isShuffle);
  isShuffleRef.current = isShuffle;
  const repeatModeRef = useRef(repeatMode);
  repeatModeRef.current = repeatMode;
  const autoPlayNextRef = useRef(settings.autoPlayNext);
  autoPlayNextRef.current = settings.autoPlayNext;
  const volumeRef = useRef(volume);
  volumeRef.current = volume;
  const isMutedRef = useRef(isMuted);
  isMutedRef.current = isMuted;
  const cuedUnplayedTrackIdRef = useRef<string | null>(null);

  const currentTrack =
    currentIndex >= 0 && currentIndex < queue.length ? queue[currentIndex] : null;

  // Sync volume from persisted settings on initial load
  useEffect(() => {
    if (Number.isFinite(settings.volume)) {
      setVolumeState(Math.max(0, Math.min(1, settings.volume)));
    }
  }, [settings.volume]);

  const loadAndPlayIndex = useCallback(
    (targetQueue: Track[], index: number) => {
      const audio = audioRef.current;
      if (!audio) return;
      const track = targetQueue[index];
      if (!track) return;
      cuedUnplayedTrackIdRef.current = null;

      setAudioError(null);
      setCurrentTime(0);
      setDuration(track.duration || 0);

      const resolvedUrl = resolveAssetUrl(track.audioUrl);
      if (!resolvedUrl) {
        setIsPlaying(false);
        setIsBuffering(false);
        setAudioError(`Lokasi audio untuk "${track.title}" tidak ditemukan.`);
        return;
      }

      // Reset prior audio cleanly to guarantee no overlapping audio
      audio.pause();
      audio.preload = 'auto';
      audio.src = resolvedUrl;
      audio.volume = isMutedRef.current
        ? 0
        : Math.max(0, Math.min(1, Number.isFinite(volumeRef.current) ? volumeRef.current : 0.85));
      setIsBuffering(true);

      const playPromise = audio.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            setIsPlaying(true);
            setIsBuffering(false);
            void recordTrackPlay(track.id);
          })
          .catch((err: unknown) => {
            if (err instanceof DOMException && err.name === 'AbortError') {
              return;
            }
            setIsPlaying(false);
            setIsBuffering(false);
            if (err instanceof DOMException && err.name === 'NotAllowedError') {
              setAudioError(`Ketuk tombol Putar untuk memulai "${track.title}".`);
              return;
            }
            setAudioError(
              `Tidak dapat memutar "${track.title}". Periksa koneksi internet atau ketersediaan berkas audio.`,
            );
          });
      }
    },
    [recordTrackPlay],
  );

  const computeNextIndex = useCallback(
    (fromEnded: boolean): number => {
      const q = queueRef.current;
      const idx = currentIndexRef.current;
      if (q.length === 0) return -1;

      if (fromEnded && repeatModeRef.current === 'one') {
        return idx;
      }

      if (isShuffleRef.current && q.length > 1) {
        let next = idx;
        while (next === idx) {
          next = Math.floor(Math.random() * q.length);
        }
        return next;
      }

      if (idx + 1 < q.length) {
        return idx + 1;
      }

      if (repeatModeRef.current === 'all' || !fromEnded) {
        return 0;
      }

      return -1;
    },
    [],
  );

  const nextTrack = useCallback(() => {
    const q = queueRef.current;
    if (q.length === 0) return;
    const nextIdx = computeNextIndex(false);
    if (nextIdx >= 0) {
      setCurrentIndex(nextIdx);
      loadAndPlayIndex(q, nextIdx);
    }
  }, [computeNextIndex, loadAndPlayIndex]);

  const prevTrack = useCallback(() => {
    const audio = audioRef.current;
    const q = queueRef.current;
    const idx = currentIndexRef.current;
    if (q.length === 0) return;

    if (audio && audio.currentTime > 3) {
      audio.currentTime = 0;
      setCurrentTime(0);
      return;
    }

    const prevIdx = idx - 1 >= 0 ? idx - 1 : q.length - 1;
    setCurrentIndex(prevIdx);
    loadAndPlayIndex(q, prevIdx);
  }, [loadAndPlayIndex]);

  const computeNextIndexRef = useRef(computeNextIndex);
  computeNextIndexRef.current = computeNextIndex;
  const loadAndPlayIndexRef = useRef(loadAndPlayIndex);
  loadAndPlayIndexRef.current = loadAndPlayIndex;

  // Initialize single persistent HTMLAudioElement truly once on mount
  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'metadata';
    audio.volume = isMutedRef.current
      ? 0
      : Math.max(0, Math.min(1, Number.isFinite(volumeRef.current) ? volumeRef.current : 0.85));
    audioRef.current = audio;

    const handleTimeUpdate = () => {
      setCurrentTime(audio.currentTime || 0);
    };

    const handleLoadedMetadata = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
      }
      setIsBuffering(false);
    };

    const handleWaiting = () => {
      if (!audio.paused) {
        setIsBuffering(true);
      }
    };
    const handleCanPlay = () => setIsBuffering(false);
    const handlePlay = () => setIsPlaying(true);
    const handlePlaying = () => {
      setIsPlaying(true);
      setIsBuffering(false);
    };
    const handlePause = () => {
      setIsPlaying(false);
      setIsBuffering(false);
    };

    const handleEnded = () => {
      if (!autoPlayNextRef.current && repeatModeRef.current !== 'one') {
        setIsPlaying(false);
        return;
      }
      const nextIdx = computeNextIndexRef.current(true);
      if (nextIdx >= 0) {
        if (nextIdx === currentIndexRef.current && repeatModeRef.current === 'one') {
          audio.currentTime = 0;
          void audio.play().catch(() => setIsPlaying(false));
        } else {
          setCurrentIndex(nextIdx);
          loadAndPlayIndexRef.current(queueRef.current, nextIdx);
        }
      } else {
        setIsPlaying(false);
      }
    };

    const handleError = () => {
      setIsPlaying(false);
      setIsBuffering(false);
      const track = queueRef.current[currentIndexRef.current];
      const code = audio.error?.code;
      let reason = 'Berkas audio tidak dapat diputar.';
      if (code === MediaError.MEDIA_ERR_NETWORK) {
        reason = 'Koneksi terputus saat mengunduh audio.';
      } else if (code === MediaError.MEDIA_ERR_DECODE) {
        reason = 'Format atau berkas audio rusak sehingga gagal didekode.';
      } else if (code === MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED) {
        reason = 'Berkas MP3 tidak ditemukan atau tidak didukung peramban.';
      }
      setAudioError(track ? `Gagal memutar "${track.title}": ${reason}` : reason);
    };

    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('loadedmetadata', handleLoadedMetadata);
    audio.addEventListener('waiting', handleWaiting);
    audio.addEventListener('canplay', handleCanPlay);
    audio.addEventListener('play', handlePlay);
    audio.addEventListener('playing', handlePlaying);
    audio.addEventListener('pause', handlePause);
    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('error', handleError);

    return () => {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
      audio.removeEventListener('waiting', handleWaiting);
      audio.removeEventListener('canplay', handleCanPlay);
      audio.removeEventListener('play', handlePlay);
      audio.removeEventListener('playing', handlePlaying);
      audio.removeEventListener('pause', handlePause);
      audio.removeEventListener('ended', handleEnded);
      audio.removeEventListener('error', handleError);
      audioRef.current = null;
    };
  }, []);

  // Apply volume & mute
  useEffect(() => {
    if (audioRef.current) {
      const safeVol = Number.isFinite(volume) ? volume : 0.85;
      audioRef.current.volume = isMuted ? 0 : Math.max(0, Math.min(1, safeVol));
    }
  }, [volume, isMuted]);

  // Update Media Session & Document Title
  useEffect(() => {
    const appTitle = siteBranding.siteName || "LIMPO'S MUSIC PLAYER";
    if (currentTrack) {
      document.title = `${currentTrack.title} — ${currentTrack.artist} | ${appTitle}`;
      if ('mediaSession' in navigator && typeof MediaMetadata !== 'undefined') {
        try {
          navigator.mediaSession.metadata = new MediaMetadata({
            title: currentTrack.title,
            artist: currentTrack.artist,
            album: currentTrack.album,
            artwork: currentTrack.cover
              ? [
                  {
                    src: resolveAssetUrl(currentTrack.cover),
                    sizes: '512x512',
                    type: 'image/jpeg',
                  },
                ]
              : [],
          });
        } catch {
          // ignore MediaSession errors on unsupported platforms
        }
      }
    } else {
      document.title = appTitle;
    }
  }, [currentTrack, siteBranding.siteName]);

  const playTrack = useCallback(
    (track: Track, contextList?: Track[]) => {
      const list = contextList && contextList.length > 0 ? [...contextList] : [track];
      let idx = list.findIndex((t) => t.id === track.id);
      if (idx === -1) {
        list.unshift(track);
        idx = 0;
      }
      setQueue(list);
      setCurrentIndex(idx);
      loadAndPlayIndex(list, idx);
    },
    [loadAndPlayIndex],
  );

  const cueTrack = useCallback((track: Track, contextList?: Track[]) => {
    const list = contextList && contextList.length > 0 ? [...contextList] : [track];
    let idx = list.findIndex((t) => t.id === track.id);
    if (idx === -1) {
      list.unshift(track);
      idx = 0;
    }
    setQueue(list);
    setCurrentIndex(idx);
    cuedUnplayedTrackIdRef.current = track.id;
    const audio = audioRef.current;
    if (audio) {
      const resolvedUrl = resolveAssetUrl(track.audioUrl);
      if (resolvedUrl) {
        audio.pause();
        audio.src = resolvedUrl;
        audio.load();
      }
    }
    setIsPlaying(false);
    setIsBuffering(false);
    setAudioError(null);
    setCurrentTime(0);
    setDuration(track.duration || 0);
  }, []);

  const playQueueAt = useCallback(
    (index: number) => {
      if (index < 0 || index >= queueRef.current.length) return;
      setCurrentIndex(index);
      loadAndPlayIndex(queueRef.current, index);
    },
    [loadAndPlayIndex],
  );

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (!currentTrack) return;

    if (audio.paused) {
      if (!audio.currentSrc && !audio.src) {
        loadAndPlayIndex(queueRef.current, currentIndexRef.current);
        return;
      }
      setAudioError(null);
      const trackToPlay = currentTrack;
      void audio
        .play()
        .then(() => {
          setIsPlaying(true);
          setIsBuffering(false);
          if (cuedUnplayedTrackIdRef.current === trackToPlay.id) {
            cuedUnplayedTrackIdRef.current = null;
            void recordTrackPlay(trackToPlay.id);
          }
        })
        .catch((err: unknown) => {
          setIsPlaying(false);
          setIsBuffering(false);
          if (err instanceof DOMException && err.name === 'NotAllowedError') {
            setAudioError(`Ketuk tombol Putar untuk memulai "${trackToPlay.title}".`);
            return;
          }
          setAudioError(`Tidak dapat melanjutkan pemutaran "${trackToPlay.title}".`);
        });
    } else {
      audio.pause();
    }
  }, [currentTrack, loadAndPlayIndex, recordTrackPlay]);

  const seek = useCallback((seconds: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    const max = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : duration;
    const clamped = Math.max(0, Math.min(seconds, max || 0));
    audio.currentTime = clamped;
    setCurrentTime(clamped);
  }, [duration]);

  const setVolume = useCallback(
    (vol: number) => {
      const clamped = Math.max(0, Math.min(1, vol));
      setVolumeState(clamped);
      if (clamped > 0 && isMuted) {
        setIsMuted(false);
      }
      void updateAppSettings({volume: clamped});
    },
    [isMuted, updateAppSettings],
  );

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => !prev);
  }, []);

  const toggleShuffle = useCallback(() => {
    setIsShuffle((prev) => {
      const next = !prev;
      showToast(next ? 'Mode Acak (Shuffle) aktif.' : 'Mode Acak dimatikan.');
      return next;
    });
  }, [showToast]);

  const cycleRepeat = useCallback(() => {
    setRepeatMode((prev) => {
      const next: RepeatMode = prev === 'off' ? 'all' : prev === 'all' ? 'one' : 'off';
      const label =
        next === 'all'
          ? 'Ulangi semua antrean.'
          : next === 'one'
            ? 'Ulangi satu lagu.'
            : 'Mode ulang dimatikan.';
      showToast(label);
      return next;
    });
  }, [showToast]);

  const addToQueue = useCallback(
    (track: Track) => {
      if (queueRef.current.length === 0) {
        playTrack(track, [track]);
        return;
      }
      setQueue((prev) => [...prev, track]);
      showToast(`"${track.title}" ditambahkan ke antrean.`);
    },
    [playTrack, showToast],
  );

  const playNextInQueue = useCallback(
    (track: Track) => {
      if (queueRef.current.length === 0) {
        playTrack(track, [track]);
        return;
      }
      const insertAt = Math.max(0, currentIndexRef.current + 1);
      setQueue((prev) => {
        const next = [...prev];
        next.splice(insertAt, 0, track);
        return next;
      });
      showToast(`"${track.title}" akan diputar berikutnya.`);
    },
    [playTrack, showToast],
  );

  const removeFromQueue = useCallback(
    (index: number) => {
      setQueue((prev) => {
        if (index < 0 || index >= prev.length) return prev;
        const next = prev.filter((_, i) => i !== index);
        if (next.length === 0) {
          audioRef.current?.pause();
          setCurrentIndex(-1);
          setIsPlaying(false);
          setCurrentTime(0);
          return [];
        }
        if (index < currentIndexRef.current) {
          setCurrentIndex((c) => Math.max(0, c - 1));
        } else if (index === currentIndexRef.current) {
          const nextIdx = Math.min(index, next.length - 1);
          setCurrentIndex(nextIdx);
          loadAndPlayIndex(next, nextIdx);
        }
        return next;
      });
    },
    [loadAndPlayIndex],
  );

  const moveQueueItem = useCallback((fromIndex: number, toIndex: number) => {
    setQueue((prev) => {
      if (
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= prev.length ||
        toIndex >= prev.length ||
        fromIndex === toIndex
      ) {
        return prev;
      }
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);

      // Update currentIndex pointer accurately
      const cur = currentIndexRef.current;
      if (cur === fromIndex) {
        setCurrentIndex(toIndex);
      } else if (fromIndex < cur && toIndex >= cur) {
        setCurrentIndex(cur - 1);
      } else if (fromIndex > cur && toIndex <= cur) {
        setCurrentIndex(cur + 1);
      }
      return next;
    });
  }, []);

  const clearQueue = useCallback(() => {
    const cur = currentTrack;
    if (cur) {
      setQueue([cur]);
      setCurrentIndex(0);
      showToast('Antrean berikutnya dibersihkan.');
    } else {
      setQueue([]);
      setCurrentIndex(-1);
    }
  }, [currentTrack, showToast]);

  const retryCurrentTrack = useCallback(() => {
    if (currentIndex >= 0 && queue[currentIndex]) {
      loadAndPlayIndex(queue, currentIndex);
    }
  }, [currentIndex, loadAndPlayIndex, queue]);

  const clearAudioError = useCallback(() => setAudioError(null), []);

  // Media Session handlers
  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.setActionHandler('play', togglePlay);
      navigator.mediaSession.setActionHandler('pause', togglePlay);
      navigator.mediaSession.setActionHandler('nexttrack', nextTrack);
      navigator.mediaSession.setActionHandler('previoustrack', prevTrack);
      navigator.mediaSession.setActionHandler('seekto', (details) => {
        if (typeof details.seekTime === 'number') {
          seek(details.seekTime);
        }
      });
    } catch {
      // ignore unsupported handlers
    }
  }, [nextTrack, prevTrack, seek, togglePlay]);

  // Keyboard shortcuts
  useEffect(() => {
    if (!settings.keyboardShortcuts) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (
        tag === 'input' ||
        tag === 'textarea' ||
        tag === 'select' ||
        target?.isContentEditable
      ) {
        return;
      }

      if (e.key === '/') {
        e.preventDefault();
        onFocusSearch?.();
        return;
      }

      if (e.code === 'Space') {
        if (currentTrack) {
          e.preventDefault();
          togglePlay();
        }
        return;
      }

      if (e.key === 'ArrowRight') {
        if (e.shiftKey) {
          e.preventDefault();
          nextTrack();
        } else if (currentTrack) {
          e.preventDefault();
          seek((audioRef.current?.currentTime || 0) + 5);
        }
        return;
      }

      if (e.key === 'ArrowLeft') {
        if (e.shiftKey) {
          e.preventDefault();
          prevTrack();
        } else if (currentTrack) {
          e.preventDefault();
          seek((audioRef.current?.currentTime || 0) - 5);
        }
        return;
      }

      if (e.key.toLowerCase() === 'm') {
        e.preventDefault();
        toggleMute();
      } else if (e.key.toLowerCase() === 's') {
        e.preventDefault();
        toggleShuffle();
      } else if (e.key.toLowerCase() === 'r') {
        e.preventDefault();
        cycleRepeat();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    currentTrack,
    cycleRepeat,
    nextTrack,
    onFocusSearch,
    prevTrack,
    seek,
    settings.keyboardShortcuts,
    toggleMute,
    togglePlay,
    toggleShuffle,
  ]);

  const value: PlayerContextValue = {
    currentTrack,
    queue,
    currentIndex,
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
    playTrack,
    cueTrack,
    playQueueAt,
    togglePlay,
    nextTrack,
    prevTrack,
    seek,
    setVolume,
    toggleMute,
    toggleShuffle,
    cycleRepeat,
    addToQueue,
    playNextInQueue,
    removeFromQueue,
    moveQueueItem,
    clearQueue,
    retryCurrentTrack,
    clearAudioError,
  };

  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>;
};

export function usePlayer(): PlayerContextValue {
  const ctx = useContext(PlayerContext);
  if (!ctx) {
    throw new Error('usePlayer harus digunakan di dalam PlayerProvider');
  }
  return ctx;
}
