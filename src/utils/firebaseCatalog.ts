import {User} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  BOOTSTRAP_ADMIN_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import {Track} from '../types/music';

const CATALOG_COLLECTION = 'catalog_tracks';
const ADMINS_COLLECTION = 'admins';

export function isValidFirestoreTrackId(id: string): boolean {
  return /^[a-zA-Z0-9_-]{1,128}$/.test(id);
}

export function isValidFirestoreMediaUrl(val: string): boolean {
  const trimmed = val.trim();
  if (!trimmed || trimmed.length > 1000 || trimmed.includes('..')) {
    return false;
  }
  return (
    /^https:\/\/[^\s]+$/.test(trimmed) ||
    /^music\/[a-zA-Z0-9_\-./]+$/.test(trimmed) ||
    /^covers\/[a-zA-Z0-9_\-./]+$/.test(trimmed)
  );
}

export async function checkUserAdminAccess(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) {
    return false;
  }
  if (user.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase()) {
    return true;
  }
  const path = `${ADMINS_COLLECTION}/${user.uid}`;
  try {
    const snap = await getDoc(doc(db, ADMINS_COLLECTION, user.uid));
    return snap.exists() && snap.data()?.role === 'admin';
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export interface FirestoreCatalogResult {
  tracks: Track[];
  createdAtMap: Record<string, number>;
}

export async function fetchFirestoreTracks(): Promise<FirestoreCatalogResult> {
  try {
    const q = query(
      collection(db, CATALOG_COLLECTION),
      where('visibility', '==', 'public'),
      limit(100),
    );
    const snap = await getDocs(q);
    const items: {track: Track; createdMs: number}[] = [];

    snap.forEach((docSnap) => {
      const d = docSnap.data();
      if (
        typeof d.id === 'string' &&
        typeof d.title === 'string' &&
        typeof d.audioUrl === 'string' &&
        typeof d.cover === 'string'
      ) {
        const createdMs =
          d.createdAt && typeof d.createdAt.toMillis === 'function'
            ? d.createdAt.toMillis()
            : 0;
        items.push({
          createdMs,
          track: {
            id: d.id,
            title: d.title,
            artist: typeof d.artist === 'string' ? d.artist : 'Artis Tidak Diketahui',
            album: typeof d.album === 'string' ? d.album : 'Single',
            genre: typeof d.genre === 'string' ? d.genre : 'Lainnya',
            duration: typeof d.duration === 'number' && d.duration > 0 ? d.duration : 180,
            cover: d.cover,
            audioUrl: d.audioUrl,
            audioPublicId:
              typeof d.audioPublicId === 'string' && d.audioPublicId.trim()
                ? d.audioPublicId.trim()
                : undefined,
            coverPublicId:
              typeof d.coverPublicId === 'string' && d.coverPublicId.trim()
                ? d.coverPublicId.trim()
                : undefined,
            year: typeof d.year === 'number' ? d.year : undefined,
            featured: Boolean(d.featured),
            license: typeof d.license === 'string' ? d.license : undefined,
          },
        });
      }
    });

    items.sort((a, b) => b.createdMs - a.createdMs);
    const createdAtMap: Record<string, number> = {};
    items.forEach((item) => {
      createdAtMap[item.track.id] = item.createdMs;
    });

    return {
      tracks: items.map((i) => i.track),
      createdAtMap,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, CATALOG_COLLECTION);
  }
}

export async function saveTrackToFirestore(
  track: Track,
  isUpdate: boolean,
): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Silakan masuk sebagai Administrator terlebih dahulu.');
  }
  if (!currentUser.emailVerified) {
    throw new Error('Email akun Anda belum terverifikasi. Verifikasi email terlebih dahulu.');
  }

  const cleanId = track.id.trim();
  if (!isValidFirestoreTrackId(cleanId)) {
    throw new Error(
      'ID lagu hanya boleh berisi huruf, angka, tanda hubung (-), atau garis bawah (_) maksimal 128 karakter.',
    );
  }

  const cleanCover = track.cover.trim();
  const cleanAudio = track.audioUrl.trim();
  if (!isValidFirestoreMediaUrl(cleanAudio)) {
    throw new Error(
      'URL audio harus berupa tautan HTTPS (https://...) atau jalur relatif music/nama-file.mp3.',
    );
  }
  if (!isValidFirestoreMediaUrl(cleanCover)) {
    throw new Error(
      'URL sampul harus berupa tautan HTTPS (https://...) atau jalur relatif covers/nama-file.jpg.',
    );
  }

  const title = track.title.trim().slice(0, 200);
  const artist = track.artist.trim().slice(0, 150) || 'Artis Tidak Diketahui';
  const album = track.album.trim().slice(0, 150) || 'Single';
  const genre = track.genre.trim().slice(0, 80) || 'Lainnya';
  const duration = Math.min(86400, Math.max(1, Math.round(track.duration)));
  const cleanYear =
    typeof track.year === 'number' &&
    Number.isFinite(track.year) &&
    track.year >= 1900 &&
    track.year <= 2100
      ? Math.round(track.year)
      : undefined;
  const cleanLicense = track.license?.trim().slice(0, 200);
  const cleanAudioPublicId =
    track.audioPublicId?.trim() &&
    track.audioPublicId.trim().length <= 300 &&
    !track.audioPublicId.includes('..') &&
    /^[a-zA-Z0-9_\-./]+$/.test(track.audioPublicId.trim())
      ? track.audioPublicId.trim()
      : undefined;
  const cleanCoverPublicId =
    track.coverPublicId?.trim() &&
    track.coverPublicId.trim().length <= 300 &&
    !track.coverPublicId.includes('..') &&
    /^[a-zA-Z0-9_\-./]+$/.test(track.coverPublicId.trim())
      ? track.coverPublicId.trim()
      : undefined;

  if (!title) {
    throw new Error('Judul lagu wajib diisi.');
  }

  const docPath = `${CATALOG_COLLECTION}/${cleanId}`;
  const ref = doc(db, CATALOG_COLLECTION, cleanId);

  if (isUpdate) {
    const updatePayload: Record<string, unknown> = {
      title,
      artist,
      album,
      genre,
      duration,
      cover: cleanCover,
      audioUrl: cleanAudio,
      featured: Boolean(track.featured),
      updatedAt: serverTimestamp(),
    };
    if (cleanAudioPublicId) {
      updatePayload.audioPublicId = cleanAudioPublicId;
    }
    if (cleanCoverPublicId) {
      updatePayload.coverPublicId = cleanCoverPublicId;
    }
    if (cleanYear !== undefined) {
      updatePayload.year = cleanYear;
    }
    if (cleanLicense) {
      updatePayload.license = cleanLicense;
    }

    try {
      await updateDoc(ref, updatePayload);
      return;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, docPath);
    }
  } else {
    const createPayload: Record<string, unknown> = {
      id: cleanId,
      title,
      artist,
      album,
      genre,
      duration,
      cover: cleanCover,
      audioUrl: cleanAudio,
      featured: Boolean(track.featured),
      visibility: 'public',
      createdByUid: currentUser.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (cleanAudioPublicId) {
      createPayload.audioPublicId = cleanAudioPublicId;
    }
    if (cleanCoverPublicId) {
      createPayload.coverPublicId = cleanCoverPublicId;
    }
    if (cleanYear !== undefined) {
      createPayload.year = cleanYear;
    }
    if (cleanLicense) {
      createPayload.license = cleanLicense;
    }

    try {
      await setDoc(ref, createPayload);
      return;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, docPath);
    }
  }
}

export async function deleteTrackFromFirestore(trackId: string): Promise<void> {
  const cleanId = trackId.trim();
  if (!isValidFirestoreTrackId(cleanId)) {
    throw new Error('ID lagu tidak valid.');
  }
  const docPath = `${CATALOG_COLLECTION}/${cleanId}`;
  try {
    await deleteDoc(doc(db, CATALOG_COLLECTION, cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

export function formatAdminFirestoreError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  try {
    const parsed = JSON.parse(raw) as {error?: string};
    if (parsed && typeof parsed.error === 'string') {
      if (parsed.error.toLowerCase().includes('insufficient permissions')) {
        return `Akses ditolak oleh aturan keamanan Firestore. Pastikan Anda login dengan email Administrator terverifikasi (${BOOTSTRAP_ADMIN_EMAIL}).`;
      }
      return parsed.error;
    }
  } catch {
    // not JSON, use raw message
  }
  return raw;
}
