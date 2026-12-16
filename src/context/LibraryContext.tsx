import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  AppSettings,
  MusicCatalog,
  PlayHistoryItem,
  SiteBranding,
  Track,
  UserPlaylist,
} from '../types/music';
import {fetchSharedCatalog, resolveAssetUrl} from '../utils/catalog';
import {
  DEFAULT_SITE_BRANDING,
  fetchSiteBranding,
  subscribeSiteBranding,
} from '../utils/firebaseBranding';
import {
  fetchFirestoreTracks,
  incrementFirestoreTrackPlayCount,
  subscribeFirestoreTracks,
} from '../utils/firebaseCatalog';
import {
  addTrackToPlaylist,
  clearAllLocalData,
  clearPlayHistory,
  createPlaylist,
  DEFAULT_SETTINGS,
  deletePlaylist,
  exportLocalBackup,
  getAllFavorites,
  getAllPlaylists,
  getPlayHistory,
  getSettings,
  importLocalBackup,
  recordPlayHistory,
  removeTrackFromPlaylist,
  renamePlaylist,
  reorderPlaylistTracks,
  saveSettings,
  setFavorite,
} from '../utils/indexedDb';

interface LibraryContextValue {
  catalog: MusicCatalog | null;
  tracks: Track[];
  firestoreTracks: Track[];
  firestoreTrackIds: Set<string>;
  trackMap: Map<string, Track>;
  catalogLoading: boolean;
  catalogError: string | null;
  catalogWarnings: string[];
  siteBranding: SiteBranding;
  reloadCatalog: () => Promise<void>;
  reloadBranding: () => Promise<void>;

  playlists: UserPlaylist[];
  favoriteIds: Set<string>;
  history: PlayHistoryItem[];
  settings: AppSettings;

  createUserPlaylist: (name: string, initialTrackIds?: string[]) => Promise<UserPlaylist | null>;
  renameUserPlaylist: (id: string, name: string) => Promise<void>;
  deleteUserPlaylist: (id: string) => Promise<void>;
  addSongToPlaylist: (playlistId: string, trackId: string) => Promise<void>;
  removeSongFromPlaylist: (playlistId: string, trackIndex: number) => Promise<void>;
  moveSongInPlaylist: (playlistId: string, fromIndex: number, toIndex: number) => Promise<void>;

  toggleFavoriteTrack: (trackId: string) => Promise<void>;
  recordTrackPlay: (trackId: string) => Promise<void>;
  clearHistoryList: () => Promise<void>;
  updateAppSettings: (partial: Partial<AppSettings>) => Promise<void>;
  exportBackupJson: () => Promise<string>;
  importBackupJson: (jsonText: string) => Promise<void>;
  resetLocalStorage: () => Promise<void>;

  toast: string | null;
  showToast: (msg: string) => void;
  shareTargetTrack: Track | null;
  openShareTrack: (track: Track) => void;
  closeShareTrack: () => void;
}

const LibraryContext = createContext<LibraryContextValue | null>(null);

export const LibraryProvider: React.FC<{children: React.ReactNode}> = ({children}) => {
  const [catalog, setCatalog] = useState<MusicCatalog | null>(null);
  const [firestoreTracks, setFirestoreTracks] = useState<Track[]>([]);
  const [siteBranding, setSiteBranding] = useState<SiteBranding>(DEFAULT_SITE_BRANDING);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [catalogWarnings, setCatalogWarnings] = useState<string[]>([]);

  const [playlists, setPlaylists] = useState<UserPlaylist[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const [history, setHistory] = useState<PlayHistoryItem[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [toast, setToast] = useState<string | null>(null);
  const [shareTargetTrack, setShareTargetTrack] = useState<Track | null>(null);

  const openShareTrack = useCallback((track: Track) => {
    setShareTargetTrack(track);
  }, []);

  const closeShareTrack = useCallback(() => {
    setShareTargetTrack(null);
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const bundledCatalogRef = useRef<MusicCatalog | null>(null);
  const bundledWarningsRef = useRef<string[]>([]);

  const applyMergedCatalog = useCallback(
    (
      bundledCatalog: MusicCatalog,
      cloudTracks: Track[],
      extraWarnings: string[] = [],
    ) => {
      const cloudById = new Map<string, Track>();
      cloudTracks.forEach((t) => cloudById.set(t.id, t));
      const bundledRemaining = bundledCatalog.tracks.filter((t) => !cloudById.has(t.id));
      const mergedTracks = [...cloudTracks, ...bundledRemaining];

      setFirestoreTracks(cloudTracks);
      setCatalog({
        ...bundledCatalog,
        tracks: mergedTracks,
      });
      setCatalogWarnings([...bundledWarningsRef.current, ...extraWarnings]);
    },
    [],
  );

  const reloadBranding = useCallback(async () => {
    try {
      const loadedBranding = await fetchSiteBranding();
      setSiteBranding(loadedBranding);
    } catch {
      // Keep default branding if offline or unreachable
    }
  }, []);

  const reloadCatalog = useCallback(async () => {
    setCatalogLoading(true);
    setCatalogError(null);
    try {
      const [{catalog: loaded, warnings}, cloudResult, brandingResult] = await Promise.all([
        fetchSharedCatalog(),
        fetchFirestoreTracks().catch((cloudErr) => ({
          tracks: [] as Track[],
          createdAtMap: {} as Record<string, number>,
          error: cloudErr instanceof Error ? cloudErr.message : String(cloudErr),
        })),
        fetchSiteBranding().catch(() => DEFAULT_SITE_BRANDING),
      ]);

      bundledCatalogRef.current = loaded;
      bundledWarningsRef.current = warnings;

      const extraWarnings: string[] = [];
      if ('error' in cloudResult && cloudResult.error && navigator.onLine) {
        extraWarnings.push(
          'Katalog sinkronisasi Firestore belum dapat dimuat; menampilkan katalog bawaan.',
        );
      }

      setSiteBranding(brandingResult);
      applyMergedCatalog(loaded, cloudResult.tracks || [], extraWarnings);
    } catch (err) {
      setCatalogError(
        err instanceof Error ? err.message : 'Gagal memuat katalog musik bersama.',
      );
    } finally {
      setCatalogLoading(false);
    }
  }, [applyMergedCatalog]);

  useEffect(() => {
    void reloadCatalog();
  }, [reloadCatalog]);

  // Real-time Firestore synchronization so installed PWAs reflect uploaded/edited tracks & branding immediately
  useEffect(() => {
    const unsubTracks = subscribeFirestoreTracks(
      (result) => {
        if (!bundledCatalogRef.current) {
          setFirestoreTracks(result.tracks);
          return;
        }
        applyMergedCatalog(bundledCatalogRef.current, result.tracks);
        setCatalogError(null);
        setCatalogLoading(false);
      },
      () => {
        // Keep current cached/loaded tracks cleanly when offline
      },
    );

    const unsubBranding = subscribeSiteBranding(
      (branding) => {
        setSiteBranding(branding);
      },
      () => {
        // Keep current branding cleanly when offline
      },
    );

    const handleOnlineSync = () => {
      void reloadCatalog();
    };

    window.addEventListener('online', handleOnlineSync);

    return () => {
      unsubTracks();
      unsubBranding();
      window.removeEventListener('online', handleOnlineSync);
    };
  }, [applyMergedCatalog, reloadCatalog]);

  useEffect(() => {
    const loadLocal = async () => {
      try {
        const [pl, favs, hist, loadedSettings] = await Promise.all([
          getAllPlaylists(),
          getAllFavorites(),
          getPlayHistory(),
          getSettings(),
        ]);
        setPlaylists(pl);
        setFavoriteIds(new Set(favs.map((f) => f.trackId)));
        setHistory(hist);
        setSettings(loadedSettings);
      } catch {
        // Fallback gracefully if IndexedDB is restricted
      }
    };
    void loadLocal();
  }, []);

  useEffect(() => {
    const hasPersonalTheme =
      typeof window !== 'undefined' &&
      window.localStorage.getItem('limpo_user_theme_override') === '1';
    const activeTheme = hasPersonalTheme ? settings.theme : siteBranding.accentTheme;
    document.documentElement.setAttribute('data-theme', activeTheme);
  }, [settings.theme, siteBranding.accentTheme]);

  useEffect(() => {
    document.title = siteBranding.siteName || "LIMPO'S MUSIC PLAYER";
    const iconLink = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (iconLink) {
      const resolvedIcon = siteBranding.iconUrl ? resolveAssetUrl(siteBranding.iconUrl) : '';
      iconLink.href = resolvedIcon || './icon.svg';
    }
  }, [siteBranding.siteName, siteBranding.iconUrl]);

  const tracks = useMemo(() => catalog?.tracks || [], [catalog]);

  const firestoreTrackIds = useMemo(
    () => new Set(firestoreTracks.map((t) => t.id)),
    [firestoreTracks],
  );
  const firestoreTrackIdsRef = useRef(firestoreTrackIds);
  firestoreTrackIdsRef.current = firestoreTrackIds;

  const trackMap = useMemo(() => {
    const map = new Map<string, Track>();
    tracks.forEach((t) => map.set(t.id, t));
    return map;
  }, [tracks]);

  const createUserPlaylist = useCallback(
    async (name: string, initialTrackIds: string[] = []) => {
      const clean = name.trim();
      if (!clean) return null;
      const created = await createPlaylist(clean, initialTrackIds);
      setPlaylists((prev) => [created, ...prev]);
      showToast(`Playlist "${created.name}" berhasil dibuat.`);
      return created;
    },
    [showToast],
  );

  const renameUserPlaylist = useCallback(
    async (id: string, name: string) => {
      const clean = name.trim();
      if (!clean) return;
      const updated = await renamePlaylist(id, clean);
      if (updated) {
        setPlaylists((prev) => prev.map((p) => (p.id === id ? updated : p)));
        showToast(`Nama playlist diperbarui menjadi "${updated.name}".`);
      }
    },
    [showToast],
  );

  const deleteUserPlaylist = useCallback(
    async (id: string) => {
      await deletePlaylist(id);
      setPlaylists((prev) => prev.filter((p) => p.id !== id));
      showToast('Playlist dihapus dari penyimpanan lokal.');
    },
    [showToast],
  );

  const addSongToPlaylist = useCallback(
    async (playlistId: string, trackId: string) => {
      const updated = await addTrackToPlaylist(playlistId, trackId);
      if (updated) {
        setPlaylists((prev) => prev.map((p) => (p.id === playlistId ? updated : p)));
        showToast(`Lagu ditambahkan ke "${updated.name}".`);
      }
    },
    [showToast],
  );

  const removeSongFromPlaylist = useCallback(
    async (playlistId: string, trackIndex: number) => {
      const updated = await removeTrackFromPlaylist(playlistId, trackIndex);
      if (updated) {
        setPlaylists((prev) => prev.map((p) => (p.id === playlistId ? updated : p)));
        showToast('Lagu dihapus dari playlist.');
      }
    },
    [showToast],
  );

  const moveSongInPlaylist = useCallback(
    async (playlistId: string, fromIndex: number, toIndex: number) => {
      const updated = await reorderPlaylistTracks(playlistId, fromIndex, toIndex);
      if (updated) {
        setPlaylists((prev) => prev.map((p) => (p.id === playlistId ? updated : p)));
      }
    },
    [],
  );

  const toggleFavoriteTrack = useCallback(
    async (trackId: string) => {
      const currentlyLiked = favoriteIds.has(trackId);
      await setFavorite(trackId, !currentlyLiked);
      setFavoriteIds((prev) => {
        const next = new Set(prev);
        if (currentlyLiked) {
          next.delete(trackId);
        } else {
          next.add(trackId);
        }
        return next;
      });
      showToast(currentlyLiked ? 'Dihapus dari Favorit.' : 'Ditambahkan ke Favorit.');
    },
    [favoriteIds, showToast],
  );

  const lastPlayIncrementRef = useRef<Record<string, number>>({});

  const recordTrackPlay = useCallback(async (trackId: string) => {
    try {
      const nextHistory = await recordPlayHistory(trackId);
      setHistory(nextHistory);
    } catch {
      // ignore if IndexedDB unavailable
    }

    if (firestoreTrackIdsRef.current.has(trackId)) {
      const now = Date.now();
      const prev = lastPlayIncrementRef.current[trackId] || 0;
      if (now - prev >= 10_000) {
        lastPlayIncrementRef.current[trackId] = now;
        void incrementFirestoreTrackPlayCount(trackId);
      }
    }
  }, []);

  const clearHistoryList = useCallback(async () => {
    await clearPlayHistory();
    setHistory([]);
    showToast('Riwayat pemutaran berhasil dibersihkan.');
  }, [showToast]);

  const updateAppSettings = useCallback(
    async (partial: Partial<AppSettings>) => {
      if (partial.theme && typeof window !== 'undefined') {
        window.localStorage.setItem('limpo_user_theme_override', '1');
      }
      const next = {...settings, ...partial};
      setSettings(next);
      try {
        await saveSettings(next);
      } catch {
        // ignore
      }
    },
    [settings],
  );

  const exportBackupJson = useCallback(async () => {
    const payload = await exportLocalBackup();
    return JSON.stringify(payload, null, 2);
  }, []);

  const importBackupJson = useCallback(
    async (jsonText: string) => {
      const parsed: unknown = JSON.parse(jsonText);
      const restored = await importLocalBackup(parsed);
      setPlaylists(restored.playlists);
      setFavoriteIds(new Set(restored.favorites.map((f) => f.trackId)));
      setHistory(restored.history);
      setSettings(restored.settings);
      showToast(
        `Cadangan dipulihkan (${restored.playlists.length} playlist, ${restored.favorites.length} favorit).`,
      );
    },
    [showToast],
  );

  const resetLocalStorage = useCallback(async () => {
    await clearAllLocalData();
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem('limpo_user_theme_override');
    }
    setPlaylists([]);
    setFavoriteIds(new Set());
    setHistory([]);
    setSettings(DEFAULT_SETTINGS);
    showToast('Seluruh data lokal perangkat telah direset.');
  }, [showToast]);

  const value: LibraryContextValue = {
    catalog,
    tracks,
    firestoreTracks,
    firestoreTrackIds,
    trackMap,
    catalogLoading,
    catalogError,
    catalogWarnings,
    siteBranding,
    reloadCatalog,
    reloadBranding,
    playlists,
    favoriteIds,
    history,
    settings,
    createUserPlaylist,
    renameUserPlaylist,
    deleteUserPlaylist,
    addSongToPlaylist,
    removeSongFromPlaylist,
    moveSongInPlaylist,
    toggleFavoriteTrack,
    recordTrackPlay,
    clearHistoryList,
    updateAppSettings,
    exportBackupJson,
    importBackupJson,
    resetLocalStorage,
    toast,
    showToast,
    shareTargetTrack,
    openShareTrack,
    closeShareTrack,
  };

  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>;
};

export function useLibrary(): LibraryContextValue {
  const ctx = useContext(LibraryContext);
  if (!ctx) {
    throw new Error('useLibrary harus digunakan di dalam LibraryProvider');
  }
  return ctx;
}
