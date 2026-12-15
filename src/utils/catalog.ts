import {MusicCatalog, RecommendedPlaylist, Track} from '../types/music';

export const APP_VERSION = '2.0.0';

/**
 * Resolves relative asset paths (e.g. "music/senja-elektrik.mp3" or "covers/hero.jpg")
 * against Vite's BASE_URL so both root dev server and GitHub Pages subdirectory URLs work.
 */
export function isSafeAssetUrl(path: string): boolean {
  const trimmed = path.trim();
  if (!trimmed) return false;
  if (/^[a-zA-Z][a-zA-Z\d+.-]*:/.test(trimmed)) {
    return /^https?:\/\//i.test(trimmed);
  }
  return !trimmed.startsWith('//');
}

export function resolveAssetUrl(path: string): string {
  const trimmed = path.trim();
  if (!trimmed || !isSafeAssetUrl(trimmed)) return '';
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  const normalizedPath = trimmed.replace(/^\/+/, '');
  return `${normalizedBase}${normalizedPath}`;
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function formatPlayCount(count?: number): string {
  const safe =
    typeof count === 'number' && Number.isFinite(count) && count >= 0
      ? Math.floor(count)
      : 0;
  return `${safe.toLocaleString('id-ID')}x diputar`;
}

export function validateCatalog(raw: unknown): {
  catalog: MusicCatalog;
  warnings: string[];
} {
  const warnings: string[] = [];

  if (!raw || typeof raw !== 'object') {
    throw new Error('Format file music.json tidak valid (bukan objek JSON).');
  }

  const data = raw as Record<string, unknown>;
  const rawTracks = Array.isArray(data.tracks) ? data.tracks : [];

  if (!Array.isArray(data.tracks)) {
    warnings.push('Properti "tracks" tidak ditemukan pada music.json.');
  }

  const validTracks: Track[] = [];
  const seenIds = new Set<string>();

  rawTracks.forEach((item, index) => {
    if (!item || typeof item !== 'object') {
      warnings.push(`Entri lagu indeks #${index + 1} diabaikan karena bukan objek.`);
      return;
    }
    const t = item as Record<string, unknown>;
    const id = typeof t.id === 'string' && t.id.trim() ? t.id.trim() : '';
    const title = typeof t.title === 'string' && t.title.trim() ? t.title.trim() : '';
    const artist = typeof t.artist === 'string' && t.artist.trim() ? t.artist.trim() : 'Artis Tidak Diketahui';
    const album = typeof t.album === 'string' && t.album.trim() ? t.album.trim() : 'Single';
    const genre = typeof t.genre === 'string' && t.genre.trim() ? t.genre.trim() : 'Lainnya';
    const duration = typeof t.duration === 'number' && t.duration > 0 ? t.duration : 0;
    const cover = typeof t.cover === 'string' ? t.cover.trim() : '';
    const audioUrl = typeof t.audioUrl === 'string' ? t.audioUrl.trim() : '';

    if (!id || !title || !audioUrl) {
      warnings.push(
        `Entri lagu #${index + 1} (${title || id || 'tanpa judul'}) dilewati karena field wajib (id, title, audioUrl) tidak lengkap.`,
      );
      return;
    }
    if (seenIds.has(id)) {
      warnings.push(`ID lagu duplikat "${id}" dilewati.`);
      return;
    }
    seenIds.add(id);

    const rawUpdatedAt = t.updatedAt;
    const parsedUpdatedAt =
      typeof rawUpdatedAt === 'number' && Number.isFinite(rawUpdatedAt) && rawUpdatedAt > 0
        ? Math.floor(rawUpdatedAt)
        : typeof rawUpdatedAt === 'string' && rawUpdatedAt.trim()
          ? (() => {
              const ms = Date.parse(rawUpdatedAt);
              return Number.isFinite(ms) && ms > 0 ? Math.floor(ms) : undefined;
            })()
          : undefined;

    validTracks.push({
      id,
      title,
      artist,
      album,
      genre,
      duration,
      cover,
      audioUrl,
      year: typeof t.year === 'number' ? t.year : undefined,
      featured: Boolean(t.featured),
      license: typeof t.license === 'string' ? t.license : undefined,
      updatedAt: parsedUpdatedAt,
    });
  });

  const rawRecommended = Array.isArray(data.recommendedPlaylists) ? data.recommendedPlaylists : [];
  const recommendedPlaylists: RecommendedPlaylist[] = rawRecommended
    .filter((p): p is Record<string, unknown> => Boolean(p && typeof p === 'object'))
    .map((p, idx) => ({
      id: typeof p.id === 'string' && p.id.trim() ? p.id.trim() : `rec-${idx}`,
      title: typeof p.title === 'string' && p.title.trim() ? p.title.trim() : 'Playlist Pilihan',
      description: typeof p.description === 'string' ? p.description : '',
      cover: typeof p.cover === 'string' ? p.cover : '',
      trackIds: Array.isArray(p.trackIds)
        ? p.trackIds.filter((tid): tid is string => typeof tid === 'string' && seenIds.has(tid))
        : [],
    }))
    .filter((p) => p.trackIds.length > 0);

  return {
    catalog: {
      libraryName:
        typeof data.libraryName === 'string' && data.libraryName.trim()
          ? data.libraryName.trim()
          : "LIMPO'S MUSIC LIBRARY",
      version: typeof data.version === 'string' ? data.version : '1.0.0',
      updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : '',
      heroCover: typeof data.heroCover === 'string' ? data.heroCover : 'covers/hero-studio.jpg',
      tracks: validTracks,
      recommendedPlaylists,
    },
    warnings,
  };
}

export async function fetchSharedCatalog(): Promise<{
  catalog: MusicCatalog;
  warnings: string[];
}> {
  const url = resolveAssetUrl('music.json');
  const response = await fetch(url, {cache: 'no-cache'});
  if (!response.ok) {
    throw new Error(`Gagal memuat katalog music.json (HTTP ${response.status}).`);
  }
  const raw = await response.json();
  return validateCatalog(raw);
}
