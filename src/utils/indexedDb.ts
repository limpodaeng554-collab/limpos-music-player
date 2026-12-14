import {AppSettings, FavoriteRecord, PlayHistoryItem, UserPlaylist} from '../types/music';

const DB_NAME = 'limpos-music-player-db';
const DB_VERSION = 1;

const STORE_PLAYLISTS = 'playlists';
const STORE_FAVORITES = 'favorites';
const STORE_HISTORY = 'history';
const STORE_SETTINGS = 'settings';

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'obsidian-violet',
  volume: 0.85,
  keyboardShortcuts: true,
  autoPlayNext: true,
};

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB tidak didukung di peramban ini.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_PLAYLISTS)) {
        db.createObjectStore(STORE_PLAYLISTS, {keyPath: 'id'});
      }
      if (!db.objectStoreNames.contains(STORE_FAVORITES)) {
        db.createObjectStore(STORE_FAVORITES, {keyPath: 'trackId'});
      }
      if (!db.objectStoreNames.contains(STORE_HISTORY)) {
        const historyStore = db.createObjectStore(STORE_HISTORY, {keyPath: 'id'});
        historyStore.createIndex('playedAt', 'playedAt', {unique: false});
      }
      if (!db.objectStoreNames.contains(STORE_SETTINGS)) {
        db.createObjectStore(STORE_SETTINGS, {keyPath: 'key'});
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Gagal membuka database lokal.'));
  });
}

function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

// --- PLAYLISTS ---
export async function getAllPlaylists(): Promise<UserPlaylist[]> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PLAYLISTS, 'readonly');
    const req = tx.objectStore(STORE_PLAYLISTS).getAll();
    req.onsuccess = () => {
      const list = (req.result as UserPlaylist[]) || [];
      resolve(list.sort((a, b) => b.updatedAt - a.updatedAt));
    };
    req.onerror = () => reject(req.error);
  });
}

export async function savePlaylist(playlist: UserPlaylist): Promise<UserPlaylist> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PLAYLISTS, 'readwrite');
    tx.objectStore(STORE_PLAYLISTS).put(playlist);
    tx.oncomplete = () => resolve(playlist);
    tx.onerror = () => reject(tx.error);
  });
}

export async function createPlaylist(
  name: string,
  initialTrackIds: string[] = [],
): Promise<UserPlaylist> {
  const now = Date.now();
  const playlist: UserPlaylist = {
    id: generateId('pl'),
    name: name.trim(),
    trackIds: [...initialTrackIds],
    createdAt: now,
    updatedAt: now,
  };
  return savePlaylist(playlist);
}

export async function renamePlaylist(id: string, newName: string): Promise<UserPlaylist | null> {
  const all = await getAllPlaylists();
  const target = all.find((p) => p.id === id);
  if (!target) return null;
  const updated: UserPlaylist = {
    ...target,
    name: newName.trim(),
    updatedAt: Date.now(),
  };
  return savePlaylist(updated);
}

export async function deletePlaylist(id: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PLAYLISTS, 'readwrite');
    tx.objectStore(STORE_PLAYLISTS).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function addTrackToPlaylist(
  playlistId: string,
  trackId: string,
): Promise<UserPlaylist | null> {
  const all = await getAllPlaylists();
  const target = all.find((p) => p.id === playlistId);
  if (!target) return null;
  const updated: UserPlaylist = {
    ...target,
    trackIds: [...target.trackIds, trackId],
    updatedAt: Date.now(),
  };
  return savePlaylist(updated);
}

export async function removeTrackFromPlaylist(
  playlistId: string,
  trackIndex: number,
): Promise<UserPlaylist | null> {
  const all = await getAllPlaylists();
  const target = all.find((p) => p.id === playlistId);
  if (!target) return null;
  const nextIds = target.trackIds.filter((_, idx) => idx !== trackIndex);
  const updated: UserPlaylist = {
    ...target,
    trackIds: nextIds,
    updatedAt: Date.now(),
  };
  return savePlaylist(updated);
}

export async function reorderPlaylistTracks(
  playlistId: string,
  fromIndex: number,
  toIndex: number,
): Promise<UserPlaylist | null> {
  const all = await getAllPlaylists();
  const target = all.find((p) => p.id === playlistId);
  if (!target) return null;
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= target.trackIds.length ||
    toIndex >= target.trackIds.length
  ) {
    return target;
  }
  const nextIds = [...target.trackIds];
  const [moved] = nextIds.splice(fromIndex, 1);
  nextIds.splice(toIndex, 0, moved);
  const updated: UserPlaylist = {
    ...target,
    trackIds: nextIds,
    updatedAt: Date.now(),
  };
  return savePlaylist(updated);
}

// --- FAVORITES ---
export async function getAllFavorites(): Promise<FavoriteRecord[]> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_FAVORITES, 'readonly');
    const req = tx.objectStore(STORE_FAVORITES).getAll();
    req.onsuccess = () => {
      const list = (req.result as FavoriteRecord[]) || [];
      resolve(list.sort((a, b) => b.addedAt - a.addedAt));
    };
    req.onerror = () => reject(req.error);
  });
}

export async function setFavorite(trackId: string, liked: boolean): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_FAVORITES, 'readwrite');
    const store = tx.objectStore(STORE_FAVORITES);
    if (liked) {
      store.put({trackId, addedAt: Date.now()} satisfies FavoriteRecord);
    } else {
      store.delete(trackId);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

// --- PLAY HISTORY ---
const MAX_HISTORY_ITEMS = 500;

export async function getPlayHistory(): Promise<PlayHistoryItem[]> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_HISTORY, 'readonly');
    const req = tx.objectStore(STORE_HISTORY).getAll();
    req.onsuccess = () => {
      const list = (req.result as PlayHistoryItem[]) || [];
      resolve(list.sort((a, b) => b.playedAt - a.playedAt));
    };
    req.onerror = () => reject(req.error);
  });
}

export async function recordPlayHistory(trackId: string): Promise<PlayHistoryItem[]> {
  const existing = await getPlayHistory();
  const entry: PlayHistoryItem = {
    id: generateId('hist'),
    trackId,
    playedAt: Date.now(),
  };
  // Deduplicate immediate repeat at top
  const filtered = existing.filter((h, idx) => !(idx === 0 && h.trackId === trackId));
  const nextList = [entry, ...filtered].slice(0, MAX_HISTORY_ITEMS);
  const toDelete = [entry, ...filtered].slice(MAX_HISTORY_ITEMS);

  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_HISTORY, 'readwrite');
    const store = tx.objectStore(STORE_HISTORY);
    store.put(entry);
    toDelete.forEach((old) => store.delete(old.id));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  return nextList;
}

export async function clearPlayHistory(): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_HISTORY, 'readwrite');
    tx.objectStore(STORE_HISTORY).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

// --- SETTINGS ---
export async function getSettings(): Promise<AppSettings> {
  try {
    const db = await openDatabase();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_SETTINGS, 'readonly');
      const req = tx.objectStore(STORE_SETTINGS).get('app_settings');
      req.onsuccess = () => {
        const record = req.result as {key: string; value: Partial<AppSettings>} | undefined;
        resolve({...DEFAULT_SETTINGS, ...(record?.value || {})});
      };
      req.onerror = () => resolve(DEFAULT_SETTINGS);
    });
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_SETTINGS, 'readwrite');
    tx.objectStore(STORE_SETTINGS).put({key: 'app_settings', value: settings});
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

// --- STORAGE MANAGEMENT & PERSISTENCE ---
export async function getStorageUsage(): Promise<{
  usageBytes: number | null;
  quotaBytes: number | null;
  persisted: boolean | null;
}> {
  let usageBytes: number | null = null;
  let quotaBytes: number | null = null;
  let persisted: boolean | null = null;

  if (typeof navigator !== 'undefined' && navigator.storage) {
    if (navigator.storage.estimate) {
      try {
        const est = await navigator.storage.estimate();
        usageBytes = typeof est.usage === 'number' ? est.usage : null;
        quotaBytes = typeof est.quota === 'number' ? est.quota : null;
      } catch {
        // ignore
      }
    }
    if (navigator.storage.persisted) {
      try {
        persisted = await navigator.storage.persisted();
      } catch {
        // ignore
      }
    }
  }
  return {usageBytes, quotaBytes, persisted};
}

export async function requestPersistentStorage(): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.persist) {
    try {
      return await navigator.storage.persist();
    } catch {
      return false;
    }
  }
  return false;
}

export interface LocalBackupPayload {
  app: string;
  exportedAt: string;
  playlists: UserPlaylist[];
  favorites: FavoriteRecord[];
  history: PlayHistoryItem[];
  settings: AppSettings;
}

export async function exportLocalBackup(): Promise<LocalBackupPayload> {
  const [playlists, favorites, history, settings] = await Promise.all([
    getAllPlaylists(),
    getAllFavorites(),
    getPlayHistory(),
    getSettings(),
  ]);
  return {
    app: "LIMPO'S MUSIC PLAYER",
    exportedAt: new Date().toISOString(),
    playlists,
    favorites,
    history,
    settings,
  };
}

export async function importLocalBackup(raw: unknown): Promise<{
  playlists: UserPlaylist[];
  favorites: FavoriteRecord[];
  history: PlayHistoryItem[];
  settings: AppSettings;
}> {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Format berkas cadangan tidak valid.');
  }
  const data = raw as Partial<LocalBackupPayload>;
  const playlists = Array.isArray(data.playlists)
    ? data.playlists.filter(
        (p): p is UserPlaylist =>
          Boolean(p && typeof p.id === 'string' && typeof p.name === 'string' && Array.isArray(p.trackIds)),
      )
    : [];
  const favorites = Array.isArray(data.favorites)
    ? data.favorites.filter(
        (f): f is FavoriteRecord => Boolean(f && typeof f.trackId === 'string'),
      )
    : [];
  const history = Array.isArray(data.history)
    ? data.history
        .filter((h): h is PlayHistoryItem => Boolean(h && typeof h.id === 'string' && typeof h.trackId === 'string'))
        .slice(0, MAX_HISTORY_ITEMS)
    : [];
  const settings: AppSettings = {
    ...DEFAULT_SETTINGS,
    ...(data.settings && typeof data.settings === 'object' ? data.settings : {}),
  };

  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(
      [STORE_PLAYLISTS, STORE_FAVORITES, STORE_HISTORY, STORE_SETTINGS],
      'readwrite',
    );
    const plStore = tx.objectStore(STORE_PLAYLISTS);
    const favStore = tx.objectStore(STORE_FAVORITES);
    const histStore = tx.objectStore(STORE_HISTORY);
    const setStore = tx.objectStore(STORE_SETTINGS);

    playlists.forEach((p) => plStore.put(p));
    favorites.forEach((f) => favStore.put({trackId: f.trackId, addedAt: f.addedAt || Date.now()}));
    history.forEach((h) => histStore.put(h));
    setStore.put({key: 'app_settings', value: settings});

    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  const [nextPl, nextFav, nextHist, nextSettings] = await Promise.all([
    getAllPlaylists(),
    getAllFavorites(),
    getPlayHistory(),
    getSettings(),
  ]);

  return {
    playlists: nextPl,
    favorites: nextFav,
    history: nextHist,
    settings: nextSettings,
  };
}

export async function clearAllLocalData(): Promise<void> {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(
      [STORE_PLAYLISTS, STORE_FAVORITES, STORE_HISTORY, STORE_SETTINGS],
      'readwrite',
    );
    tx.objectStore(STORE_PLAYLISTS).clear();
    tx.objectStore(STORE_FAVORITES).clear();
    tx.objectStore(STORE_HISTORY).clear();
    tx.objectStore(STORE_SETTINGS).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
