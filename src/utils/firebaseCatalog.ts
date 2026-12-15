import {User} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  DocumentData,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  query,
  QuerySnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  BOOTSTRAP_ADMIN_EMAIL,
  db,
  handleFirestoreError,
  logFirestoreError,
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

function extractTimestampMillis(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
    return Math.floor(value);
  }
  if (typeof value === 'string' && value.trim()) {
    const parsed = Date.parse(value);
    if (Number.isFinite(parsed) && parsed > 0) {
      return Math.floor(parsed);
    }
    return undefined;
  }
  if (value && typeof value === 'object') {
    const maybeTs = value as {toMillis?: () => number; seconds?: number; nanoseconds?: number};
    if (typeof maybeTs.toMillis === 'function') {
      const ms = maybeTs.toMillis();
      if (Number.isFinite(ms) && ms > 0) {
        return Math.floor(ms);
      }
    }
    if (typeof maybeTs.seconds === 'number' && Number.isFinite(maybeTs.seconds)) {
      const nanos = typeof maybeTs.nanoseconds === 'number' ? maybeTs.nanoseconds : 0;
      const ms = maybeTs.seconds * 1000 + Math.floor(nanos / 1_000_000);
      if (ms > 0) {
        return Math.floor(ms);
      }
    }
  }
  return undefined;
}

function parseCatalogQuerySnapshot(
  snap: QuerySnapshot<DocumentData>,
): FirestoreCatalogResult {
  const items: {track: Track; createdMs: number}[] = [];

  snap.forEach((docSnap) => {
    const d = docSnap.data();
    if (
      typeof d.id === 'string' &&
      typeof d.title === 'string' &&
      typeof d.audioUrl === 'string' &&
      typeof d.cover === 'string'
    ) {
      const createdMs = extractTimestampMillis(d.createdAt) ?? 0;
      const updatedMs = extractTimestampMillis(d.updatedAt);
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
          playCount:
            typeof d.playCount === 'number' && Number.isFinite(d.playCount) && d.playCount >= 0
              ? Math.floor(d.playCount)
              : 0,
          updatedAt: updatedMs,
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
}

export async function fetchFirestoreTracks(): Promise<FirestoreCatalogResult> {
  try {
    const q = query(
      collection(db, CATALOG_COLLECTION),
      where('visibility', '==', 'public'),
      limit(200),
    );
    const snap = await getDocs(q);
    return parseCatalogQuerySnapshot(snap);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, CATALOG_COLLECTION);
  }
}

export async function fetchFirestoreTrackById(trackId: string): Promise<Track | null> {
  const cleanId = trackId.trim();
  if (!isValidFirestoreTrackId(cleanId)) {
    return null;
  }
  const path = `${CATALOG_COLLECTION}/${cleanId}`;
  try {
    const snap = await getDoc(doc(db, CATALOG_COLLECTION, cleanId));
    if (!snap.exists()) {
      return null;
    }
    const d = snap.data();
    if (
      d.visibility !== 'public' ||
      typeof d.id !== 'string' ||
      typeof d.title !== 'string' ||
      typeof d.audioUrl !== 'string' ||
      typeof d.cover !== 'string'
    ) {
      return null;
    }
    return {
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
      playCount:
        typeof d.playCount === 'number' && Number.isFinite(d.playCount) && d.playCount >= 0
          ? Math.floor(d.playCount)
          : 0,
      updatedAt: extractTimestampMillis(d.updatedAt),
    };
  } catch (error) {
    logFirestoreError(error, OperationType.GET, path);
    return null;
  }
}

export function subscribeFirestoreTracks(
  onUpdate: (result: FirestoreCatalogResult) => void,
  onError?: (serializedError: string) => void,
): () => void {
  const q = query(
    collection(db, CATALOG_COLLECTION),
    where('visibility', '==', 'public'),
    limit(200),
  );
  return onSnapshot(
    q,
    (snap) => {
      onUpdate(parseCatalogQuerySnapshot(snap));
    },
    (error) => {
      const serialized = logFirestoreError(error, OperationType.LIST, CATALOG_COLLECTION);
      onError?.(serialized);
    },
  );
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
      audioPublicId: cleanAudioPublicId ?? deleteField(),
      coverPublicId: cleanCoverPublicId ?? deleteField(),
      featured: Boolean(track.featured),
      updatedAt: serverTimestamp(),
    };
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
      playCount: 0,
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

export async function incrementFirestoreTrackPlayCount(trackId: string): Promise<void> {
  const cleanId = trackId.trim();
  if (!isValidFirestoreTrackId(cleanId)) {
    return;
  }
  const docPath = `${CATALOG_COLLECTION}/${cleanId}`;
  try {
    await updateDoc(doc(db, CATALOG_COLLECTION, cleanId), {
      playCount: increment(1),
    });
  } catch (error) {
    logFirestoreError(error, OperationType.UPDATE, docPath);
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

export interface ResetUploadedTracksResult {
  deletedCount: number;
  cloudinaryPublicIds: string[];
}

export async function resetUploadedFirestoreTracks(
  onProgress?: (percent: number, processed: number, total: number) => void,
): Promise<ResetUploadedTracksResult> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Silakan masuk sebagai Administrator terlebih dahulu.');
  }
  if (!currentUser.emailVerified) {
    throw new Error('Email akun Anda belum terverifikasi. Verifikasi email terlebih dahulu.');
  }

  const cloudinaryIds = new Set<string>();
  let deletedCount = 0;
  let estimatedTotal = 0;

  onProgress?.(5, 0, 0);

  for (let pass = 0; pass < 20; pass += 1) {
    let snap;
    try {
      const q = query(
        collection(db, CATALOG_COLLECTION),
        where('visibility', '==', 'public'),
        limit(250),
      );
      snap = await getDocs(q);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, CATALOG_COLLECTION);
    }

    if (snap.empty) {
      break;
    }

    const docs = snap.docs;
    if (pass === 0) {
      estimatedTotal = docs.length;
    } else {
      estimatedTotal = deletedCount + docs.length;
    }

    const chunkSize = 50;
    for (let i = 0; i < docs.length; i += chunkSize) {
      const chunk = docs.slice(i, i + chunkSize);
      const batch = writeBatch(db);

      chunk.forEach((docSnap) => {
        const d = docSnap.data();
        if (typeof d.audioPublicId === 'string' && d.audioPublicId.trim()) {
          cloudinaryIds.add(d.audioPublicId.trim());
        }
        if (typeof d.coverPublicId === 'string' && d.coverPublicId.trim()) {
          cloudinaryIds.add(d.coverPublicId.trim());
        }
        batch.delete(docSnap.ref);
      });

      try {
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, CATALOG_COLLECTION);
      }

      deletedCount += chunk.length;
      const denom = Math.max(estimatedTotal, deletedCount, 1);
      const isLastChunkInLastPass = docs.length < 250 && i + chunk.length >= docs.length;
      const pct = isLastChunkInLastPass
        ? 100
        : Math.min(95, Math.max(10, Math.round((deletedCount / denom) * 95)));
      onProgress?.(pct, deletedCount, denom);
    }

    if (docs.length < 250) {
      break;
    }
  }

  onProgress?.(100, deletedCount, deletedCount);

  return {
    deletedCount,
    cloudinaryPublicIds: Array.from(cloudinaryIds),
  };
}

export async function clearFeaturedFirestoreTracks(): Promise<number> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Silakan masuk sebagai Administrator terlebih dahulu.');
  }
  if (!currentUser.emailVerified) {
    throw new Error('Email akun Anda belum terverifikasi. Verifikasi email terlebih dahulu.');
  }

  let snap;
  try {
    const q = query(
      collection(db, CATALOG_COLLECTION),
      where('visibility', '==', 'public'),
      limit(250),
    );
    snap = await getDocs(q);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, CATALOG_COLLECTION);
  }

  const featuredDocs = snap.docs.filter((docSnap) => Boolean(docSnap.data()?.featured));
  if (featuredDocs.length === 0) {
    return 0;
  }

  const chunkSize = 100;
  for (let i = 0; i < featuredDocs.length; i += chunkSize) {
    const chunk = featuredDocs.slice(i, i + chunkSize);
    const batch = writeBatch(db);
    chunk.forEach((docSnap) => {
      batch.update(docSnap.ref, {
        featured: false,
        updatedAt: serverTimestamp(),
      });
    });

    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, CATALOG_COLLECTION);
    }
  }

  return featuredDocs.length;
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
