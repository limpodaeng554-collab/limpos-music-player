import {
  deleteDoc,
  deleteField,
  doc,
  DocumentData,
  DocumentSnapshot,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  logFirestoreError,
  OperationType,
} from '../firebase';
import {SiteBranding, ThemePreset} from '../types/music';
import {isValidFirestoreMediaUrl} from './firebaseCatalog';

const SITE_SETTINGS_COLLECTION = 'site_settings';
const BRANDING_DOC_ID = 'branding';
const BRANDING_PATH = `${SITE_SETTINGS_COLLECTION}/${BRANDING_DOC_ID}`;

const VALID_THEMES = new Set<ThemePreset>([
  'obsidian-violet',
  'midnight-electric',
  'oled-pure',
]);

export const DEFAULT_SITE_BRANDING: SiteBranding = {
  id: BRANDING_DOC_ID,
  siteName: "LIMPO'S MUSIC PLAYER",
  libraryName: "LIMPO'S MUSIC LIBRARY",
  heroKicker: "Perpustakaan Musik LIMPO'S",
  heroTitle: 'Dengarkan Koleksi Musik Terkurasi Tanpa Batas dan Tanpa Iklan',
  heroSubtitle:
    "Akses katalog musik LIMPO'S secara daring langsung dari peramban. Susun playlist pribadi, tandai lagu favorit, dan atur antrean pemutaran yang tersimpan aman di perangkat Anda.",
  bannerUrl: 'covers/hero-studio.jpg',
  accentTheme: 'obsidian-violet',
  showFeaturedSection: true,
  showRecommendedPlaylists: true,
  footerNote: 'Shared Music Library Zero-Cost Edition',
};

function sanitizePublicId(val?: string): string | undefined {
  const trimmed = val?.trim();
  if (
    trimmed &&
    trimmed.length <= 300 &&
    !trimmed.includes('..') &&
    /^[a-zA-Z0-9_\-./]+$/.test(trimmed)
  ) {
    return trimmed;
  }
  return undefined;
}

function parseSiteBrandingSnapshot(
  snap: DocumentSnapshot<DocumentData>,
): SiteBranding {
  if (!snap.exists()) {
    return DEFAULT_SITE_BRANDING;
  }
  const d = snap.data();
  const accentTheme = VALID_THEMES.has(d.accentTheme as ThemePreset)
    ? (d.accentTheme as ThemePreset)
    : DEFAULT_SITE_BRANDING.accentTheme;

  return {
    id: BRANDING_DOC_ID,
    siteName:
      typeof d.siteName === 'string' && d.siteName.trim()
        ? d.siteName.trim()
        : DEFAULT_SITE_BRANDING.siteName,
    libraryName:
      typeof d.libraryName === 'string' && d.libraryName.trim()
        ? d.libraryName.trim()
        : DEFAULT_SITE_BRANDING.libraryName,
    heroKicker:
      typeof d.heroKicker === 'string' &&
      d.heroKicker.trim() &&
      d.heroKicker.trim() !== 'Perpustakaan Musik Bersama · Edisi Gratis Rp0'
        ? d.heroKicker.trim()
        : DEFAULT_SITE_BRANDING.heroKicker,
    heroTitle:
      typeof d.heroTitle === 'string' && d.heroTitle.trim()
        ? d.heroTitle.trim()
        : DEFAULT_SITE_BRANDING.heroTitle,
    heroSubtitle:
      typeof d.heroSubtitle === 'string' &&
      d.heroSubtitle.trim() &&
      d.heroSubtitle.trim() !==
        'Akses katalog musik bersama secara daring langsung dari peramban. Susun playlist pribadi, tandai lagu favorit, dan atur antrean pemutaran yang tersimpan aman di perangkat Anda.'
        ? d.heroSubtitle.trim()
        : DEFAULT_SITE_BRANDING.heroSubtitle,
    bannerUrl:
      typeof d.bannerUrl === 'string' && isValidFirestoreMediaUrl(d.bannerUrl)
        ? d.bannerUrl.trim()
        : DEFAULT_SITE_BRANDING.bannerUrl,
    bannerPublicId:
      typeof d.bannerPublicId === 'string' ? sanitizePublicId(d.bannerPublicId) : undefined,
    iconUrl:
      typeof d.iconUrl === 'string' && isValidFirestoreMediaUrl(d.iconUrl)
        ? d.iconUrl.trim()
        : undefined,
    iconPublicId:
      typeof d.iconPublicId === 'string' ? sanitizePublicId(d.iconPublicId) : undefined,
    accentTheme,
    showFeaturedSection:
      typeof d.showFeaturedSection === 'boolean'
        ? d.showFeaturedSection
        : DEFAULT_SITE_BRANDING.showFeaturedSection,
    showRecommendedPlaylists:
      typeof d.showRecommendedPlaylists === 'boolean'
        ? d.showRecommendedPlaylists
        : DEFAULT_SITE_BRANDING.showRecommendedPlaylists,
    footerNote:
      typeof d.footerNote === 'string' && d.footerNote.trim()
        ? d.footerNote.trim()
        : DEFAULT_SITE_BRANDING.footerNote,
  };
}

export async function fetchSiteBranding(): Promise<SiteBranding> {
  try {
    const snap = await getDoc(doc(db, SITE_SETTINGS_COLLECTION, BRANDING_DOC_ID));
    return parseSiteBrandingSnapshot(snap);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, BRANDING_PATH);
  }
}

export function subscribeSiteBranding(
  onUpdate: (branding: SiteBranding) => void,
  onError?: (serializedError: string) => void,
): () => void {
  const ref = doc(db, SITE_SETTINGS_COLLECTION, BRANDING_DOC_ID);
  return onSnapshot(
    ref,
    (snap) => {
      onUpdate(parseSiteBrandingSnapshot(snap));
    },
    (error) => {
      const serialized = logFirestoreError(error, OperationType.GET, BRANDING_PATH);
      onError?.(serialized);
    },
  );
}

export async function saveSiteBranding(branding: SiteBranding): Promise<SiteBranding> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Silakan masuk sebagai Administrator terlebih dahulu.');
  }
  if (!currentUser.emailVerified) {
    throw new Error('Email akun Anda belum terverifikasi. Verifikasi email terlebih dahulu.');
  }

  const siteName = branding.siteName.trim().slice(0, 80);
  const libraryName = branding.libraryName.trim().slice(0, 100);
  const heroKicker = branding.heroKicker.trim().slice(0, 100);
  const heroTitle = branding.heroTitle.trim().slice(0, 160);
  const heroSubtitle = branding.heroSubtitle.trim().slice(0, 400);
  const bannerUrl = branding.bannerUrl.trim();
  const iconUrl = branding.iconUrl?.trim() || '';
  const footerNote = branding.footerNote.trim().slice(0, 200);
  const accentTheme = VALID_THEMES.has(branding.accentTheme)
    ? branding.accentTheme
    : DEFAULT_SITE_BRANDING.accentTheme;

  if (!siteName) throw new Error('Nama aplikasi wajib diisi.');
  if (!libraryName) throw new Error('Nama perpustakaan wajib diisi.');
  if (!heroKicker) throw new Error('Teks pembuka banner wajib diisi.');
  if (!heroTitle) throw new Error('Judul banner utama wajib diisi.');
  if (!heroSubtitle) throw new Error('Deskripsi banner wajib diisi.');
  if (!footerNote) throw new Error('Catatan footer wajib diisi.');

  if (!isValidFirestoreMediaUrl(bannerUrl)) {
    throw new Error(
      'URL gambar banner harus berupa tautan HTTPS (https://...) atau jalur relatif covers/nama-file.jpg.',
    );
  }
  if (iconUrl && !isValidFirestoreMediaUrl(iconUrl)) {
    throw new Error(
      'URL ikon aplikasi harus berupa tautan HTTPS (https://...) atau jalur relatif covers/nama-file.png.',
    );
  }

  const cleanBannerPublicId = sanitizePublicId(branding.bannerPublicId);
  const cleanIconPublicId = iconUrl ? sanitizePublicId(branding.iconPublicId) : undefined;

  const ref = doc(db, SITE_SETTINGS_COLLECTION, BRANDING_DOC_ID);

  let exists = false;
  try {
    const existingSnap = await getDoc(ref);
    exists = existingSnap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, BRANDING_PATH);
  }

  if (exists) {
    const updatePayload: Record<string, unknown> = {
      siteName,
      libraryName,
      heroKicker,
      heroTitle,
      heroSubtitle,
      bannerUrl,
      bannerPublicId: cleanBannerPublicId ?? deleteField(),
      iconUrl: iconUrl ? iconUrl : deleteField(),
      iconPublicId: cleanIconPublicId ?? deleteField(),
      accentTheme,
      showFeaturedSection: Boolean(branding.showFeaturedSection),
      showRecommendedPlaylists: Boolean(branding.showRecommendedPlaylists),
      footerNote,
      updatedByUid: currentUser.uid,
      updatedAt: serverTimestamp(),
    };
    try {
      await updateDoc(ref, updatePayload);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, BRANDING_PATH);
    }
  } else {
    const createPayload: Record<string, unknown> = {
      id: BRANDING_DOC_ID,
      siteName,
      libraryName,
      heroKicker,
      heroTitle,
      heroSubtitle,
      bannerUrl,
      accentTheme,
      showFeaturedSection: Boolean(branding.showFeaturedSection),
      showRecommendedPlaylists: Boolean(branding.showRecommendedPlaylists),
      footerNote,
      updatedByUid: currentUser.uid,
      updatedAt: serverTimestamp(),
    };
    if (cleanBannerPublicId) {
      createPayload.bannerPublicId = cleanBannerPublicId;
    }
    if (iconUrl) {
      createPayload.iconUrl = iconUrl;
    }
    if (cleanIconPublicId) {
      createPayload.iconPublicId = cleanIconPublicId;
    }
    try {
      await setDoc(ref, createPayload);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, BRANDING_PATH);
    }
  }

  return {
    id: BRANDING_DOC_ID,
    siteName,
    libraryName,
    heroKicker,
    heroTitle,
    heroSubtitle,
    bannerUrl,
    bannerPublicId: cleanBannerPublicId,
    iconUrl: iconUrl || undefined,
    iconPublicId: cleanIconPublicId,
    accentTheme,
    showFeaturedSection: Boolean(branding.showFeaturedSection),
    showRecommendedPlaylists: Boolean(branding.showRecommendedPlaylists),
    footerNote,
  };
}

export async function resetSiteBranding(): Promise<SiteBranding> {
  try {
    await deleteDoc(doc(db, SITE_SETTINGS_COLLECTION, BRANDING_DOC_ID));
    return DEFAULT_SITE_BRANDING;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, BRANDING_PATH);
  }
}
