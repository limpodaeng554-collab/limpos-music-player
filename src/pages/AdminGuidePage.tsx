import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Cloud,
  Copy,
  Database,
  Edit3,
  FolderGit2,
  Image as ImageIcon,
  KeyRound,
  Loader2,
  LogOut,
  Mail,
  Music,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {useAdminAuth} from '../context/AdminAuthContext';
import {useLibrary} from '../context/LibraryContext';
import {BOOTSTRAP_ADMIN_EMAIL} from '../firebase';
import {Track} from '../types/music';
import {formatDuration, isSafeAssetUrl} from '../utils/catalog';
import {
  deleteTrackFromFirestore,
  formatAdminFirestoreError,
  saveTrackToFirestore,
} from '../utils/firebaseCatalog';
import {
  buildJsDelivrAssetUrl,
  commitRepoMusicJson,
  fetchRepoMusicJson,
  uploadAssetToGitHubRepo,
} from '../utils/githubAdmin';
import {
  formatBytesCompact,
  getCloudinaryFrontendConfig,
  MAX_CLOUDINARY_AUDIO_BYTES,
  MAX_CLOUDINARY_IMAGE_BYTES,
  uploadToCloudinaryUnsigned,
  validateAudioFileForCloudinary,
  validateCoverFileForCloudinary,
} from '../utils/cloudinary';

type StorageMode = 'local' | 'github-release' | 'internet-archive' | 'external-url';
type EmailAuthMode = 'google' | 'password';
type UploadDestination = 'cloudinary' | 'github';

export const AdminGuidePage: React.FC = () => {
  const {
    catalog,
    tracks,
    firestoreTracks,
    firestoreTrackIds,
    catalogWarnings,
    reloadCatalog,
    showToast,
  } = useLibrary();

  const {
    firebaseUser,
    firebaseAuthReady,
    isFirebaseAdmin,
    isFirebaseAuthenticating,
    firebaseAuthError,
    loginWithGoogle,
    loginWithEmailPassword,
    sendVerificationEmail,
    logoutFirebaseAdmin,
    clearFirebaseAuthError,
    session,
    isAuthenticating,
    authError,
    loginWithGitHubToken,
    logoutAdmin,
    clearAuthError,
  } = useAdminAuth();

  // Firebase Email / Google Login State
  const [emailAuthMode, setEmailAuthMode] = useState<EmailAuthMode>('google');
  const [emailInput, setEmailInput] = useState(BOOTSTRAP_ADMIN_EMAIL);
  const [passwordInput, setPasswordInput] = useState('');

  // Firestore Admin CRUD & Cloudinary Unsigned State
  const cloudinaryConfig = useMemo(() => getCloudinaryFrontendConfig(), []);
  const [uploadDestination, setUploadDestination] = useState<UploadDestination>('cloudinary');

  const [savingFirestore, setSavingFirestore] = useState(false);
  const [firestoreActionError, setFirestoreActionError] = useState<string | null>(null);
  const [firestoreSuccessMsg, setFirestoreSuccessMsg] = useState<string | null>(null);
  const [editingFirestoreId, setEditingFirestoreId] = useState<string | null>(null);
  const [editingSourceTrack, setEditingSourceTrack] = useState<Track | null>(null);
  const [confirmDeleteCloudId, setConfirmDeleteCloudId] = useState<string | null>(null);

  // Upload progress percentages
  const [audioUploadProgress, setAudioUploadProgress] = useState<number | null>(null);
  const [coverUploadProgress, setCoverUploadProgress] = useState<number | null>(null);

  // GitHub Login Form State (never hardcoded token, never persisted to localStorage)
  const [repoInput, setRepoInput] = useState('limpodaeng554-collab/limpos-music-player');
  const [tokenInput, setTokenInput] = useState('');
  const [showGitHubSection, setShowGitHubSection] = useState(false);

  // Authenticated Remote Catalog State (GitHub)
  const [remoteTracks, setRemoteTracks] = useState<Track[]>([]);
  const [remoteSha, setRemoteSha] = useState<string>('');
  const [loadingRemote, setLoadingRemote] = useState(false);
  const [remoteError, setRemoteError] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Direct Upload files (Cloudinary Free primary or GitHub repo fallback)
  const [mp3File, setMp3File] = useState<File | null>(null);
  const [coverUploadFile, setCoverUploadFile] = useState<File | null>(null);
  const [coverPreviewUrl, setCoverPreviewUrl] = useState<string | null>(null);
  const [showInlineGitHubConnect, setShowInlineGitHubConnect] = useState(false);

  useEffect(() => {
    if (!coverUploadFile) {
      setCoverPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(coverUploadFile);
    setCoverPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [coverUploadFile]);

  // Catalog Entry Builder / Publisher fields
  const [storageMode, setStorageMode] = useState<StorageMode>('github-release');
  const [id, setId] = useState('limpo-009');
  const [title, setTitle] = useState('Judul Lagu Baru');
  const [artist, setArtist] = useState('Nama Artis');
  const [album, setAlbum] = useState('Nama Album');
  const [genre, setGenre] = useState('Synthwave');
  const [duration, setDuration] = useState('185');
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [license, setLicense] = useState('Karya Original · Izin Publikasi Resmi');
  const [coverFile, setCoverFile] = useState('senja-elektrik.jpg');
  const [audioFile, setAudioFile] = useState('lagu-baru.mp3');
  const [featured, setFeatured] = useState(false);

  const [ghRepo, setGhRepo] = useState('limpodaeng554-collab/limpos-music-player');
  const [ghTag, setGhTag] = useState('audio-vol-1');
  const [iaIdentifier, setIaIdentifier] = useState('koleksi-limpo-vol-1');
  const [customAudioUrl, setCustomAudioUrl] = useState(
    'https://limpodaeng554-collab.github.io/limpo-audio-vol-2/music/lagu-baru.mp3',
  );
  const [copied, setCopied] = useState(false);

  const loadRemoteCatalog = useCallback(async () => {
    if (!session) return;
    setLoadingRemote(true);
    setRemoteError(null);
    try {
      const {catalogData, sha} = await fetchRepoMusicJson(session);
      const rawTracks = Array.isArray(catalogData.tracks) ? (catalogData.tracks as Track[]) : [];
      setRemoteTracks(rawTracks);
      setRemoteSha(sha);
    } catch (err) {
      setRemoteError(
        err instanceof Error ? err.message : 'Gagal memuat music.json dari repositori GitHub.',
      );
    } finally {
      setLoadingRemote(false);
    }
  }, [session]);

  useEffect(() => {
    if (session) {
      setShowGitHubSection(true);
      void loadRemoteCatalog();
    } else {
      setRemoteTracks([]);
      setRemoteSha('');
      setRemoteError(null);
    }
  }, [session, loadRemoteCatalog]);

  const storageBreakdown = useMemo(() => {
    const external = tracks.filter((t) => /^https?:\/\//i.test(t.audioUrl)).length;
    const local = tracks.length - external;
    return {local, external, cloud: firestoreTracks.length};
  }, [tracks, firestoreTracks.length]);

  const resolvedAudioUrl = useMemo(() => {
    const cleanFile = audioFile.trim().replace(/^music\//, '') || 'lagu-baru.mp3';
    if (storageMode === 'local') {
      return `music/${cleanFile}`;
    }
    if (storageMode === 'github-release') {
      const repo = ghRepo.trim().replace(/^\/+|\/+$/g, '') || 'user/repo';
      const tag = ghTag.trim() || 'audio-vol-1';
      return `https://github.com/${repo}/releases/download/${tag}/${cleanFile}`;
    }
    if (storageMode === 'internet-archive') {
      const item = iaIdentifier.trim() || 'koleksi-audio';
      return `https://archive.org/download/${item}/${cleanFile}`;
    }
    return customAudioUrl.trim() || `music/${cleanFile}`;
  }, [storageMode, audioFile, ghRepo, ghTag, iaIdentifier, customAudioUrl]);

  const resolvedCover = useMemo(() => {
    const trimmed = coverFile.trim();
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    return `covers/${trimmed.replace(/^covers\//, '') || 'senja-elektrik.jpg'}`;
  }, [coverFile]);

  const trackEntryObject: Track = useMemo(() => {
    const parsedYear = Number(year);
    return {
      id: id.trim() || 'limpo-009',
      title: title.trim() || 'Judul Lagu Baru',
      artist: artist.trim() || 'Nama Artis',
      album: album.trim() || 'Nama Album',
      genre: genre.trim() || 'Lainnya',
      duration: Math.max(1, Number(duration) || 180),
      cover: resolvedCover,
      audioUrl: resolvedAudioUrl,
      audioPublicId: editingSourceTrack?.audioPublicId,
      coverPublicId: editingSourceTrack?.coverPublicId,
      year:
        Number.isFinite(parsedYear) && parsedYear >= 1900 && parsedYear <= 2100
          ? Math.round(parsedYear)
          : new Date().getFullYear(),
      featured,
      license: license.trim() || 'Karya Original · Izin Publikasi Resmi',
    };
  }, [
    id,
    title,
    artist,
    album,
    genre,
    duration,
    resolvedCover,
    resolvedAudioUrl,
    editingSourceTrack,
    year,
    featured,
    license,
  ]);

  const generatedSnippet = JSON.stringify(trackEntryObject, null, 2);

  // Firebase Auth Handlers
  const handleGoogleLogin = async () => {
    const ok = await loginWithGoogle();
    if (ok) {
      showToast('Berhasil masuk sebagai Administrator terverifikasi.');
    }
  };

  const handleEmailPasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await loginWithEmailPassword(emailInput, passwordInput);
    if (ok) {
      setPasswordInput('');
      showToast('Berhasil masuk dengan email Administrator.');
    }
  };

  const handleLoadTrackForEdit = (t: Track) => {
    setEditingFirestoreId(t.id);
    setEditingSourceTrack(t);
    setMp3File(null);
    setCoverUploadFile(null);
    setId(t.id);
    setTitle(t.title);
    setArtist(t.artist);
    setAlbum(t.album);
    setGenre(t.genre);
    setDuration(String(t.duration));
    setYear(String(t.year || new Date().getFullYear()));
    setLicense(t.license || 'Karya Original · Izin Publikasi Resmi');
    setFeatured(Boolean(t.featured));
    setCoverFile(t.cover.replace(/^covers\//, ''));
    if (/^https?:\/\//i.test(t.audioUrl)) {
      setStorageMode('external-url');
      setCustomAudioUrl(t.audioUrl);
    } else {
      setStorageMode('local');
      setAudioFile(t.audioUrl.replace(/^music\//, ''));
    }
    setFirestoreActionError(null);
    setFirestoreSuccessMsg(null);
  };

  const handleCancelEdit = () => {
    setEditingFirestoreId(null);
    setEditingSourceTrack(null);
    setMp3File(null);
    setCoverUploadFile(null);
    setId(`limpo-${String(tracks.length + 1).padStart(3, '0')}`);
    setFirestoreActionError(null);
    setFirestoreSuccessMsg(null);
  };

  const handleSelectMp3File = (file: File | null) => {
    setFirestoreActionError(null);
    setFirestoreSuccessMsg(null);
    if (!file) {
      setMp3File(null);
      return;
    }

    const validationError = validateAudioFileForCloudinary(file);
    if (validationError) {
      setMp3File(null);
      setFirestoreActionError(validationError);
      return;
    }

    setMp3File(file);
    const cleanSlug = file.name
      .replace(/\.mp3$/i, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    const readableTitle = file.name
      .replace(/\.mp3$/i, '')
      .replace(/[-_]+/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase());

    setAudioFile(file.name);
    if (title === 'Judul Lagu Baru' && readableTitle) {
      setTitle(readableTitle);
    }
    if ((id === 'limpo-009' || id.startsWith('limpo-')) && cleanSlug && !editingFirestoreId) {
      setId(cleanSlug.slice(0, 64));
    }

    // Detect MP3 audio duration locally in browser
    const objectUrl = URL.createObjectURL(file);
    const probe = new Audio();
    probe.preload = 'metadata';
    probe.onloadedmetadata = () => {
      if (Number.isFinite(probe.duration) && probe.duration > 0) {
        setDuration(String(Math.round(probe.duration)));
      }
      URL.revokeObjectURL(objectUrl);
    };
    probe.onerror = () => URL.revokeObjectURL(objectUrl);
    probe.src = objectUrl;
  };

  const handleSelectCoverFile = (file: File | null) => {
    setFirestoreActionError(null);
    setFirestoreSuccessMsg(null);
    if (!file) {
      setCoverUploadFile(null);
      return;
    }

    const validationError = validateCoverFileForCloudinary(file);
    if (validationError) {
      setCoverUploadFile(null);
      setFirestoreActionError(validationError);
      return;
    }

    setCoverUploadFile(file);
    setCoverFile(file.name);
  };

  const handleSaveToFirestore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFirebaseAdmin || savingFirestore) return;

    setFirestoreActionError(null);
    setFirestoreSuccessMsg(null);

    const hasLocalFiles = Boolean(mp3File || coverUploadFile);

    if (hasLocalFiles && uploadDestination === 'cloudinary') {
      if (!cloudinaryConfig.configured) {
        setFirestoreActionError(
          'Konfigurasi Cloudinary Free (VITE_CLOUDINARY_CLOUD_NAME dan VITE_CLOUDINARY_UPLOAD_PRESET) belum diisi di GitHub Repository Variables / environment variables.',
        );
        return;
      }
    }

    if (hasLocalFiles && uploadDestination === 'github' && !session) {
      setShowInlineGitHubConnect(true);
      setFirestoreActionError(
        'Masukkan GitHub Personal Access Token di bawah untuk mengunggah file ke repositori GitHub, atau pilih tujuan Cloudinary Free.',
      );
      return;
    }

    setSavingFirestore(true);
    setAudioUploadProgress(mp3File ? 0 : null);
    setCoverUploadProgress(coverUploadFile ? 0 : null);

    try {
      let finalAudioUrl = trackEntryObject.audioUrl;
      let finalCoverUrl = trackEntryObject.cover;
      let finalAudioPublicId = editingSourceTrack?.audioPublicId;
      let finalCoverPublicId = editingSourceTrack?.coverPublicId;

      const replacedCloudinaryAssets: {publicId: string; resourceType: 'video' | 'image'}[] = [];

      if (hasLocalFiles && uploadDestination === 'cloudinary') {
        if (mp3File) {
          const audioRes = await uploadToCloudinaryUnsigned(mp3File, 'video', (pct) =>
            setAudioUploadProgress(pct),
          );
          if (editingSourceTrack?.audioPublicId && editingSourceTrack.audioPublicId !== audioRes.publicId) {
            replacedCloudinaryAssets.push({
              publicId: editingSourceTrack.audioPublicId,
              resourceType: 'video',
            });
          }
          finalAudioUrl = audioRes.secureUrl;
          finalAudioPublicId = audioRes.publicId;
        }
        if (coverUploadFile) {
          const coverRes = await uploadToCloudinaryUnsigned(coverUploadFile, 'image', (pct) =>
            setCoverUploadProgress(pct),
          );
          if (editingSourceTrack?.coverPublicId && editingSourceTrack.coverPublicId !== coverRes.publicId) {
            replacedCloudinaryAssets.push({
              publicId: editingSourceTrack.coverPublicId,
              resourceType: 'image',
            });
          }
          finalCoverUrl = coverRes.secureUrl;
          finalCoverPublicId = coverRes.publicId;
        }
      } else if (hasLocalFiles && uploadDestination === 'github' && session) {
        if (mp3File) {
          setAudioUploadProgress(35);
          const relMusic = await uploadAssetToGitHubRepo(session, 'music', mp3File);
          finalAudioUrl = buildJsDelivrAssetUrl(session, relMusic);
          setAudioUploadProgress(100);
        }
        if (coverUploadFile) {
          setCoverUploadProgress(35);
          const relCover = await uploadAssetToGitHubRepo(session, 'covers', coverUploadFile);
          finalCoverUrl = buildJsDelivrAssetUrl(session, relCover);
          setCoverUploadProgress(100);
        }
      }

      const trackPayload: Track = {
        ...trackEntryObject,
        audioUrl: finalAudioUrl,
        cover: finalCoverUrl,
        audioPublicId: finalAudioPublicId,
        coverPublicId: finalCoverPublicId,
      };

      const isUpdate =
        Boolean(editingFirestoreId && editingFirestoreId === trackPayload.id) ||
        firestoreTrackIds.has(trackPayload.id);
      await saveTrackToFirestore(trackPayload, isUpdate);

      // Inform Admin about manual Cloudinary cleanup if existing Cloudinary assets were replaced
      let cleanupNote = '';
      if (replacedCloudinaryAssets.length > 0) {
        const replacedIds = replacedCloudinaryAssets.map((a) => a.publicId).join(', ');
        cleanupNote = ` Catatan: file lama di Cloudinary (${replacedIds}) tidak dihapus otomatis — hapus manual melalui Cloudinary Media Library jika ingin menghemat kuota gratis.`;
      }

      setMp3File(null);
      setCoverUploadFile(null);
      setShowInlineGitHubConnect(false);
      setEditingFirestoreId(null);
      setEditingSourceTrack(null);

      const successText = isUpdate
        ? `"${trackPayload.title}" berhasil diperbarui di katalog bersama.${cleanupNote}`
        : `"${trackPayload.title}" berhasil diunggah & dipublikasikan ke katalog bersama.`;
      setFirestoreSuccessMsg(successText);
      showToast(
        isUpdate
          ? `"${trackPayload.title}" berhasil diperbarui di katalog bersama.`
          : `"${trackPayload.title}" berhasil diunggah & dipublikasikan ke katalog bersama.`,
      );

      await reloadCatalog();
    } catch (err) {
      setFirestoreActionError(formatAdminFirestoreError(err));
    } finally {
      setSavingFirestore(false);
      setAudioUploadProgress(null);
      setCoverUploadProgress(null);
    }
  };

  const handleDeleteFirestoreTrack = async (track: Track) => {
    if (!isFirebaseAdmin || savingFirestore) return;
    setSavingFirestore(true);
    setFirestoreActionError(null);
    setFirestoreSuccessMsg(null);
    try {
      const cloudinaryIds = [track.audioPublicId, track.coverPublicId].filter(
        (val): val is string => Boolean(val && val.trim()),
      );

      await deleteTrackFromFirestore(track.id);
      setConfirmDeleteCloudId(null);
      if (editingFirestoreId === track.id) {
        setEditingFirestoreId(null);
        setEditingSourceTrack(null);
      }

      const cloudNotice =
        cloudinaryIds.length > 0
          ? ` File di Cloudinary (${cloudinaryIds.join(', ')}) perlu dihapus manual di Cloudinary Media Library karena mode Unsigned Upload tanpa backend.`
          : '';
      const msg = `"${track.title}" dihapus dari katalog Firestore.${cloudNotice}`;
      setFirestoreSuccessMsg(msg);
      showToast(`"${track.title}" dihapus dari katalog Firestore.`);
      await reloadCatalog();
    } catch (err) {
      setFirestoreActionError(formatAdminFirestoreError(err));
    } finally {
      setSavingFirestore(false);
    }
  };

  // GitHub PAT Auth Handlers
  const handleGitHubLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await loginWithGitHubToken(tokenInput, repoInput);
    if (ok) {
      setTokenInput('');
      showToast('Berhasil masuk sebagai Administrator terverifikasi GitHub.');
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(generatedSnippet);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard restriction
    }
  };

  const handlePublishTrackToGitHub = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session || publishing) return;
    if (!id.trim() || !title.trim()) {
      showToast('ID unik dan judul lagu wajib diisi.');
      return;
    }

    setPublishing(true);
    setRemoteError(null);
    try {
      let finalAudioUrl = trackEntryObject.audioUrl;
      let finalCover = trackEntryObject.cover;

      if (mp3File) {
        finalAudioUrl = await uploadAssetToGitHubRepo(session, 'music', mp3File);
      }
      if (coverUploadFile) {
        finalCover = await uploadAssetToGitHubRepo(session, 'covers', coverUploadFile);
      }

      if (!isSafeAssetUrl(finalAudioUrl) || !isSafeAssetUrl(finalCover)) {
        throw new Error('URL audio atau sampul tidak valid.');
      }

      const {catalogData, sha} = await fetchRepoMusicJson(session);
      const currentList = Array.isArray(catalogData.tracks)
        ? (catalogData.tracks as Track[])
        : [];

      if (currentList.some((t) => t.id === trackEntryObject.id)) {
        throw new Error(`ID lagu "${trackEntryObject.id}" sudah ada di katalog.`);
      }

      const newEntry = {
        ...trackEntryObject,
        audioUrl: finalAudioUrl,
        cover: finalCover,
      };

      const updatedCatalog = {
        ...catalogData,
        updatedAt: new Date().toISOString().slice(0, 10),
        tracks: [...currentList, newEntry],
      };

      await commitRepoMusicJson(
        session,
        updatedCatalog,
        sha,
        `Tambah lagu "${newEntry.title}" via Panel Admin`,
      );

      setMp3File(null);
      setCoverUploadFile(null);
      showToast(
        `"${newEntry.title}" berhasil disimpan ke GitHub. Deployment Pages akan berjalan otomatis.`,
      );
      await loadRemoteCatalog();
      await reloadCatalog();
    } catch (err) {
      setRemoteError(
        err instanceof Error ? err.message : 'Gagal menerbitkan lagu ke repositori GitHub.',
      );
    } finally {
      setPublishing(false);
    }
  };

  const handleDeleteRemoteTrack = async (trackId: string, trackTitle: string) => {
    if (!session || publishing) return;
    setPublishing(true);
    setRemoteError(null);
    try {
      const {catalogData, sha} = await fetchRepoMusicJson(session);
      const currentList = Array.isArray(catalogData.tracks)
        ? (catalogData.tracks as Track[])
        : [];
      const nextList = currentList.filter((t) => t.id !== trackId);
      const updatedCatalog = {
        ...catalogData,
        updatedAt: new Date().toISOString().slice(0, 10),
        tracks: nextList,
      };
      await commitRepoMusicJson(
        session,
        updatedCatalog,
        sha,
        `Hapus lagu "${trackTitle}" via Panel Admin`,
      );
      setConfirmDeleteId(null);
      showToast(`"${trackTitle}" dihapus dari katalog GitHub.`);
      await loadRemoteCatalog();
      await reloadCatalog();
    } catch (err) {
      setRemoteError(
        err instanceof Error ? err.message : 'Gagal menghapus lagu dari katalog GitHub.',
      );
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="space-y-8 max-w-4xl">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
          Login &amp; Dashboard Administrator
        </h1>
        <p className="mt-1 text-sm text-zinc-400 leading-relaxed">
          Masuk dengan akun email Administrator (<code className="text-violet-300">{BOOTSTRAP_ADMIN_EMAIL}</code>)
          untuk menambah atau memperbarui katalog musik bersama secara langsung melalui Cloud
          Firestore (Paket Gratis Rp0). Pengunjung umum tetap dapat memutar musik tanpa login.
        </p>
      </div>

      {/* 1. FIREBASE EMAIL / GOOGLE ADMIN LOGIN */}
      {!firebaseAuthReady ? (
        <section className="rounded-2xl border border-white/[0.08] bg-[var(--bg-surface)] p-6 flex items-center gap-3 text-xs text-zinc-400">
          <Loader2 size={16} className="animate-spin text-violet-400" />
          <span>Memeriksa status sesi Administrator...</span>
        </section>
      ) : !isFirebaseAdmin ? (
        <section className="rounded-2xl border border-violet-500/35 bg-[var(--bg-surface)] p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="h-10 w-10 shrink-0 rounded-xl bg-violet-600/20 border border-violet-500/30 flex items-center justify-center text-violet-300">
                <Mail size={20} />
              </div>
              <div>
                <h2 className="font-display text-lg font-semibold text-white">
                  Masuk Administrator dengan Email
                </h2>
                <p className="mt-1 text-xs text-zinc-400 leading-relaxed">
                  Gunakan akun Google atau email terdaftar{' '}
                  <strong className="text-zinc-200">{BOOTSTRAP_ADMIN_EMAIL}</strong>. Autentikasi
                  berjalan melalui Firebase Authentication (Gratis Rp0).
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#09090B] p-1 self-start shrink-0">
              <button
                type="button"
                onClick={() => {
                  setEmailAuthMode('google');
                  clearFirebaseAuthError();
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  emailAuthMode === 'google'
                    ? 'bg-violet-600 text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Akun Google
              </button>
              <button
                type="button"
                onClick={() => {
                  setEmailAuthMode('password');
                  clearFirebaseAuthError();
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  emailAuthMode === 'password'
                    ? 'bg-violet-600 text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Email &amp; Sandi
              </button>
            </div>
          </div>

          {firebaseAuthError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-rose-500/35 bg-rose-950/30 p-3.5 text-xs text-rose-200"
            >
              <AlertCircle size={16} className="shrink-0 text-rose-400 mt-0.5" />
              <div className="flex-1 space-y-2">
                <p>{firebaseAuthError}</p>
                {firebaseUser && !isFirebaseAdmin && (
                  <div className="flex flex-wrap items-center gap-2">
                    {!firebaseUser.emailVerified && (
                      <button
                        type="button"
                        disabled={isFirebaseAuthenticating}
                        onClick={async () => {
                          const sent = await sendVerificationEmail();
                          if (sent) {
                            showToast(
                              `Email verifikasi dikirim ke ${firebaseUser.email}. Cek kotak masuk/spam lalu login ulang.`,
                            );
                          }
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-violet-400/40 bg-violet-500/20 px-3 py-1 text-[11px] font-medium text-violet-100 hover:bg-violet-500/30 cursor-pointer"
                      >
                        <Mail size={12} />
                        <span>Kirim Link Verifikasi Email</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void logoutFirebaseAdmin()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-rose-400/35 bg-rose-500/15 px-3 py-1 text-[11px] font-medium text-rose-100 hover:bg-rose-500/25 cursor-pointer"
                    >
                      <LogOut size={12} />
                      <span>Keluar dari {firebaseUser.email} &amp; Ganti Akun</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {emailAuthMode === 'google' ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-white/[0.08] bg-[#09090B] p-4">
              <div className="text-xs text-zinc-400 leading-relaxed">
                <p className="text-zinc-200 font-medium">
                  Login sekali klik dengan akun Google Anda (Direkomendasikan)
                </p>
                <p className="mt-0.5">
                  Pilih akun <code className="text-violet-300">{BOOTSTRAP_ADMIN_EMAIL}</code> pada
                  jendela pop-up Google untuk langsung mengelola katalog musik bersama.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleGoogleLogin()}
                disabled={isFirebaseAuthenticating}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isFirebaseAuthenticating ? (
                  <>
                    <Loader2 size={15} className="animate-spin" />
                    <span>Memverifikasi Akun...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck size={15} />
                    <span>Masuk dengan Google</span>
                  </>
                )}
              </button>
            </div>
          ) : (
            <form
              onSubmit={(e) => void handleEmailPasswordLogin(e)}
              className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs"
            >
              <label className="space-y-1.5">
                <span className="text-zinc-300 font-medium">Alamat Email Admin</span>
                <input
                  type="email"
                  required
                  value={emailInput}
                  onChange={(e) => {
                    setEmailInput(e.target.value);
                    if (firebaseAuthError) clearFirebaseAuthError();
                  }}
                  placeholder={BOOTSTRAP_ADMIN_EMAIL}
                  className="w-full rounded-xl border border-white/12 bg-[#09090B] px-3.5 py-2.5 text-sm text-zinc-100 focus:border-violet-500 focus:outline-none"
                />
              </label>

              <label className="space-y-1.5">
                <span className="text-zinc-300 font-medium">Kata Sandi</span>
                <input
                  type="password"
                  required
                  value={passwordInput}
                  onChange={(e) => {
                    setPasswordInput(e.target.value);
                    if (firebaseAuthError) clearFirebaseAuthError();
                  }}
                  placeholder="Masukkan kata sandi akun Firebase"
                  className="w-full rounded-xl border border-white/12 bg-[#09090B] px-3.5 py-2.5 text-sm text-zinc-100 focus:border-violet-500 focus:outline-none"
                />
              </label>

              <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3 pt-1">
                <p className="text-[11px] text-zinc-500">
                  Catatan: Login Email &amp; Sandi memerlukan penyedia{' '}
                  <code className="text-zinc-300">Email/Password</code> diaktifkan di{' '}
                  <a
                    href="https://console.firebase.google.com/project/gen-lang-client-0864172414/authentication/providers"
                    target="_blank"
                    rel="noreferrer"
                    className="text-violet-300 underline hover:text-violet-200"
                  >
                    Firebase Console → Sign-in method
                  </a>
                  . Masuk dengan Google aktif otomatis.
                </p>
                <button
                  type="submit"
                  disabled={isFirebaseAuthenticating || !emailInput.trim() || !passwordInput}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-40 cursor-pointer"
                >
                  {isFirebaseAuthenticating ? (
                    <>
                      <Loader2 size={15} className="animate-spin" />
                      <span>Memeriksa Email...</span>
                    </>
                  ) : (
                    <>
                      <Mail size={15} />
                      <span>Masuk dengan Email</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </section>
      ) : (
        <section className="space-y-6">
          {/* Verified Firebase Admin Profile Banner */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-emerald-500/35 bg-emerald-950/15 p-5">
            <div className="flex items-center gap-3.5 min-w-0">
              {firebaseUser?.photoURL ? (
                <img
                  src={firebaseUser.photoURL}
                  alt={firebaseUser.displayName || 'Admin'}
                  referrerPolicy="no-referrer"
                  className="h-12 w-12 rounded-full border border-white/15 shrink-0 object-cover"
                />
              ) : (
                <div className="h-12 w-12 rounded-full bg-violet-600/30 border border-violet-400/30 flex items-center justify-center text-white font-bold shrink-0">
                  {(firebaseUser?.email || 'AD').slice(0, 2).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="font-display text-base font-semibold text-white truncate">
                    {firebaseUser?.displayName || 'Administrator'}
                  </h2>
                  <span className="text-xs text-emerald-400 font-medium">
                    · Admin Email Terverifikasi
                  </span>
                </div>
                <p className="text-xs text-zinc-400 font-mono-tabular truncate">
                  {firebaseUser?.email} · Cloud Firestore (Spark Rp0)
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => void reloadCatalog()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-zinc-200 hover:bg-white/[0.08] cursor-pointer"
              >
                <RefreshCw size={14} />
                <span>Sinkronkan</span>
              </button>
              <button
                type="button"
                onClick={() => void logoutFirebaseAdmin()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2 text-xs font-medium text-rose-200 hover:bg-rose-500/20 cursor-pointer"
              >
                <LogOut size={14} />
                <span>Keluar</span>
              </button>
            </div>
          </div>

          {firestoreActionError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-rose-500/35 bg-rose-950/30 p-3.5 text-xs text-rose-200"
            >
              <AlertCircle size={16} className="shrink-0 text-rose-400 mt-0.5" />
              <span>{firestoreActionError}</span>
            </div>
          )}

          {firestoreSuccessMsg && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-xl border border-emerald-500/35 bg-emerald-950/30 p-3.5 text-xs text-emerald-200"
            >
              <CheckCircle2 size={16} className="shrink-0 text-emerald-400 mt-0.5" />
              <span>{firestoreSuccessMsg}</span>
            </div>
          )}

          {/* Cloudinary Free Unsigned Upload Info Card (Zero Backend, Rp0) */}
          <div className="rounded-2xl border border-white/[0.08] bg-[var(--bg-surface)] p-5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Database size={18} className="text-violet-400 shrink-0" />
                <div>
                  <h3 className="font-display text-sm font-semibold text-white">
                    Penyimpanan Media Cloudinary Free (Unsigned Upload · Rp0)
                  </h3>
                  <p className="text-[11px] text-zinc-400">
                    {cloudinaryConfig.configured
                      ? `Cloud Name: ${cloudinaryConfig.cloudName} · Preset: ${cloudinaryConfig.uploadPreset} · Folder: ${cloudinaryConfig.folder}`
                      : `Konfigurasi VITE_CLOUDINARY_CLOUD_NAME belum diatur (preset: ${cloudinaryConfig.uploadPreset}, folder: ${cloudinaryConfig.folder}).`}
                  </p>
                </div>
              </div>
              <a
                href="https://console.cloudinary.com/"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.04] px-3 py-1.5 text-[11px] font-medium text-zinc-200 hover:bg-white/[0.08] self-start sm:self-auto"
              >
                <Cloud size={12} />
                <span>Buka Dashboard Cloudinary</span>
              </a>
            </div>

            {!cloudinaryConfig.configured && (
              <div className="rounded-xl border border-amber-500/30 bg-amber-950/20 p-3 text-xs text-amber-200 space-y-1">
                <p className="font-semibold">Konfigurasi Cloudinary Free Diperlukan (Tanpa API Secret):</p>
                <p className="text-amber-200/90 leading-relaxed">
                  Pastikan preset unsigned{' '}
                  <code className="text-white">{cloudinaryConfig.uploadPreset}</code> (folder{' '}
                  <code className="text-white">{cloudinaryConfig.folder}</code>) aktif dan dibatasi
                  format <code className="text-white">mp3,jpg,jpeg,png,webp</code> serta ukuran
                  file di Cloudinary, lalu isi 2 variabel publik{' '}
                  <code className="text-white">VITE_CLOUDINARY_CLOUD_NAME</code> dan{' '}
                  <code className="text-white">VITE_CLOUDINARY_UPLOAD_PRESET</code> pada{' '}
                  <strong>GitHub Repository Variables</strong>. Mode Unsigned Upload tidak
                  memerlukan API Key maupun API Secret.
                </p>
              </div>
            )}

            <p className="rounded-xl border border-white/[0.06] bg-[#09090B] px-3.5 py-2.5 text-[11px] text-zinc-400 leading-relaxed">
              Aplikasi berjalan pada mode <strong className="text-zinc-200">GitHub Pages + Cloudinary Unsigned Upload</strong>{' '}
              tanpa server backend. Pemantauan kuota paket gratis dan{' '}
              <strong className="text-zinc-200">penghapusan file MP3/cover di Cloudinary dilakukan secara manual</strong>{' '}
              melalui <strong className="text-zinc-200">Cloudinary Media Library</strong> saat lagu
              diganti atau dihapus dari katalog Firestore.
            </p>
          </div>

          {/* Direct Upload & Publish to Firestore Form */}
          <form
            onSubmit={(e) => void handleSaveToFirestore(e)}
            className="rounded-2xl border border-white/[0.08] bg-[var(--bg-surface)] p-6 space-y-5"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Cloud size={18} className="text-blue-400 shrink-0" />
                <h3 className="font-display text-lg font-semibold text-white">
                  {editingFirestoreId
                    ? `Edit Lagu (${editingFirestoreId})`
                    : 'Unggah Lagu MP3 & Sampul (Cloudinary Free Rp0)'}
                </h3>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <div className="inline-flex rounded-lg border border-white/10 bg-[#09090B] p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setUploadDestination('cloudinary')}
                    className={`rounded-md px-2.5 py-1 font-medium cursor-pointer ${
                      uploadDestination === 'cloudinary'
                        ? 'bg-violet-600 text-white'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    Cloudinary Free
                  </button>
                  <button
                    type="button"
                    onClick={() => setUploadDestination('github')}
                    className={`rounded-md px-2.5 py-1 font-medium cursor-pointer ${
                      uploadDestination === 'github'
                        ? 'bg-violet-600 text-white'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    Repo GitHub
                  </button>
                </div>
                {editingFirestoreId && (
                  <button
                    type="button"
                    onClick={handleCancelEdit}
                    className="text-xs text-zinc-400 hover:text-white underline cursor-pointer"
                  >
                    Batal Edit
                  </button>
                )}
              </div>
            </div>

            <p className="text-xs text-zinc-400 leading-relaxed">
              Pilih file MP3 (maks. {Math.round(MAX_CLOUDINARY_AUDIO_BYTES / (1024 * 1024))} MB) &amp;
              gambar sampul JPG/PNG/WebP (maks.{' '}
              {Math.round(MAX_CLOUDINARY_IMAGE_BYTES / (1024 * 1024))} MB) dari perangkat Anda.
              {editingFirestoreId
                ? ' Biarkan kosong jika hanya ingin mengubah metadata tanpa mengganti file.'
                : ' URL audio dan sampul akan otomatis disimpan ke koleksi Firestore catalog_tracks.'}
            </p>

            {/* Upload File MP3 & Gambar Sampul */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl border border-dashed border-violet-500/35 bg-[#09090B] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 font-medium text-zinc-100">
                    <Music size={14} className="text-violet-400" />
                    <span>
                      Unggah File MP3 (maks.{' '}
                      {Math.round(MAX_CLOUDINARY_AUDIO_BYTES / (1024 * 1024))} MB)
                    </span>
                  </span>
                  {mp3File && (
                    <button
                      type="button"
                      onClick={() => setMp3File(null)}
                      className="text-zinc-400 hover:text-rose-300 cursor-pointer"
                      aria-label="Hapus file MP3 terpilih"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>
                <input
                  type="file"
                  accept="audio/mpeg,.mp3"
                  disabled={savingFirestore}
                  onChange={(e) => handleSelectMp3File(e.target.files?.[0] || null)}
                  className="block w-full text-zinc-400 file:mr-3 file:rounded-lg file:border-0 file:bg-violet-600/25 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-violet-200 hover:file:bg-violet-600/40 cursor-pointer disabled:opacity-40"
                />
                {mp3File && (
                  <p className="text-[11px] text-emerald-300 truncate font-mono-tabular">
                    Siap unggah: {mp3File.name} ({formatBytesCompact(mp3File.size)})
                  </p>
                )}
                {audioUploadProgress !== null && (
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] text-violet-300 font-mono-tabular">
                      <span>Mengunggah Audio...</span>
                      <span>{audioUploadProgress}%</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full bg-violet-500 transition-all"
                        style={{width: `${audioUploadProgress}%`}}
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-dashed border-blue-500/35 bg-[#09090B] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 font-medium text-zinc-100">
                    <ImageIcon size={14} className="text-blue-400" />
                    <span>
                      Unggah Cover Album (JPG/PNG/WebP, maks.{' '}
                      {Math.round(MAX_CLOUDINARY_IMAGE_BYTES / (1024 * 1024))} MB)
                    </span>
                  </span>
                  {coverUploadFile && (
                    <button
                      type="button"
                      onClick={() => setCoverUploadFile(null)}
                      className="text-zinc-400 hover:text-rose-300 cursor-pointer"
                      aria-label="Hapus gambar sampul terpilih"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  {(coverPreviewUrl || /^https?:\/\//i.test(resolvedCover)) && (
                    <img
                      src={coverPreviewUrl || resolvedCover}
                      alt="Pratinjau Sampul"
                      className="h-12 w-12 rounded-lg object-cover border border-white/15 shrink-0"
                    />
                  )}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={savingFirestore}
                    onChange={(e) => handleSelectCoverFile(e.target.files?.[0] || null)}
                    className="block w-full text-zinc-400 file:mr-3 file:rounded-lg file:border-0 file:bg-blue-600/25 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-blue-200 hover:file:bg-blue-600/40 cursor-pointer disabled:opacity-40"
                  />
                </div>
                {coverUploadFile && (
                  <p className="text-[11px] text-emerald-300 truncate font-mono-tabular">
                    Pratinjau siap: {coverUploadFile.name} ({formatBytesCompact(coverUploadFile.size)})
                  </p>
                )}
                {coverUploadProgress !== null && (
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] text-blue-300 font-mono-tabular">
                      <span>Mengunggah Cover...</span>
                      <span>{coverUploadProgress}%</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full bg-blue-500 transition-all"
                        style={{width: `${coverUploadProgress}%`}}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Optional GitHub Fallback Notice when uploadDestination === 'github' */}
            {uploadDestination === 'github' && !session && (
              <div className="rounded-xl border border-amber-500/30 bg-amber-950/20 p-3.5 space-y-3 text-xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <p className="text-amber-200 leading-relaxed">
                    <strong>Mode GitHub:</strong> Masukkan GitHub Token sementara di memori untuk
                    mengunggah langsung ke repositori GitHub.
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowInlineGitHubConnect((v) => !v)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 text-[11px] font-semibold text-amber-100 hover:bg-amber-500/25 whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
                  >
                    <KeyRound size={12} />
                    <span>
                      {showInlineGitHubConnect ? 'Tutup Form Token' : 'Hubungkan Token GitHub'}
                    </span>
                  </button>
                </div>

                {showInlineGitHubConnect && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-amber-500/20">
                    <input
                      type="text"
                      value={repoInput}
                      onChange={(e) => setRepoInput(e.target.value)}
                      placeholder="owner/repo"
                      className="rounded-lg border border-white/12 bg-[#09090B] px-3 py-2 text-xs text-zinc-100 focus:border-violet-500 focus:outline-none"
                    />
                    <input
                      type="password"
                      autoComplete="off"
                      value={tokenInput}
                      onChange={(e) => setTokenInput(e.target.value)}
                      placeholder="Tempel GitHub PAT (github_pat_...)"
                      className="rounded-lg border border-white/12 bg-[#09090B] px-3 py-2 text-xs text-zinc-100 focus:border-violet-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={isAuthenticating || !tokenInput.trim() || !repoInput.trim()}
                      onClick={async () => {
                        const ok = await loginWithGitHubToken(tokenInput, repoInput);
                        if (ok) {
                          setTokenInput('');
                          setShowInlineGitHubConnect(false);
                          showToast('Repositori GitHub terhubung.');
                        }
                      }}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-violet-600 px-3 py-2 text-xs font-semibold text-white hover:bg-violet-500 disabled:opacity-40 cursor-pointer"
                    >
                      {isAuthenticating ? (
                        <>
                          <Loader2 size={13} className="animate-spin" />
                          <span>Memverifikasi...</span>
                        </>
                      ) : (
                        <>
                          <Upload size={13} />
                          <span>Aktifkan GitHub</span>
                        </>
                      )}
                    </button>
                    {authError && (
                      <p className="sm:col-span-3 text-[11px] text-rose-300">{authError}</p>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Complete Track Metadata Form: Title, Artist, Album, Genre, Duration, Year, License, ID */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <label className="space-y-1 sm:col-span-2">
                <span className="text-zinc-400">Judul Lagu</span>
                <input
                  type="text"
                  required
                  maxLength={200}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-[#09090B] px-3 py-2 text-zinc-100 focus:border-violet-500 focus:outline-none"
                />
              </label>
              <label className="space-y-1">
                <span className="text-zinc-400">Artis</span>
                <input
                  type="text"
                  required
                  maxLength={150}
                  value={artist}
                  onChange={(e) => setArtist(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-[#09090B] px-3 py-2 text-zinc-100 focus:border-violet-500 focus:outline-none"
                />
              </label>
              <label className="space-y-1">
                <span className="text-zinc-400">Album</span>
                <input
                  type="text"
                  required
                  maxLength={150}
                  value={album}
                  onChange={(e) => setAlbum(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-[#09090B] px-3 py-2 text-zinc-100 focus:border-violet-500 focus:outline-none"
                />
              </label>
              <label className="space-y-1">
                <span className="text-zinc-400">Genre</span>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={genre}
                  onChange={(e) => setGenre(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-[#09090B] px-3 py-2 text-zinc-100 focus:border-violet-500 focus:outline-none"
                />
              </label>
              <label className="space-y-1">
                <span className="text-zinc-400">Durasi (detik)</span>
                <input
                  type="number"
                  min={1}
                  max={86400}
                  required
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-[#09090B] px-3 py-2 text-zinc-100 font-mono-tabular focus:border-violet-500 focus:outline-none"
                />
              </label>
              <label className="space-y-1">
                <span className="text-zinc-400">Tahun Rilis</span>
                <input
                  type="number"
                  min={1900}
                  max={2100}
                  required
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-[#09090B] px-3 py-2 text-zinc-100 font-mono-tabular focus:border-violet-500 focus:outline-none"
                />
              </label>
              <label className="space-y-1">
                <span className="text-zinc-400">ID Unik Lagu</span>
                <input
                  type="text"
                  required
                  maxLength={128}
                  disabled={Boolean(editingFirestoreId)}
                  value={id}
                  onChange={(e) => setId(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-[#09090B] px-3 py-2 text-zinc-100 font-mono-tabular focus:border-violet-500 focus:outline-none disabled:opacity-60"
                />
              </label>
              <label className="space-y-1 sm:col-span-2 lg:col-span-4">
                <span className="text-zinc-400">Lisensi / Hak Cipta</span>
                <input
                  type="text"
                  maxLength={200}
                  value={license}
                  onChange={(e) => setLicense(e.target.value)}
                  placeholder="Contoh: Karya Original · Izin Publikasi Resmi"
                  className="w-full rounded-lg border border-white/10 bg-[#09090B] px-3 py-2 text-zinc-100 focus:border-violet-500 focus:outline-none"
                />
              </label>
            </div>

            {!mp3File && (
              <div className="rounded-xl border border-white/[0.08] bg-[#09090B] p-3 text-[11px] text-zinc-400 space-y-1">
                <p className="truncate font-mono-tabular">
                  URL Audio Saat Ini: <span className="text-violet-300">{trackEntryObject.audioUrl}</span>
                </p>
                <p className="truncate font-mono-tabular">
                  URL Sampul Saat Ini: <span className="text-blue-300">{trackEntryObject.cover}</span>
                </p>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
              <label className="inline-flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={featured}
                  onChange={(e) => setFeatured(e.target.checked)}
                  className="rounded accent-violet-600"
                />
                <span>Tampilkan di Musik Unggulan Beranda</span>
              </label>

              <button
                type="submit"
                disabled={savingFirestore}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-40 cursor-pointer"
              >
                {savingFirestore ? (
                  <>
                    <Loader2 size={15} className="animate-spin" />
                    <span>
                      {mp3File || coverUploadFile
                        ? 'Mengunggah ke Cloud & Menyimpan...'
                        : 'Menyimpan ke Firestore...'}
                    </span>
                  </>
                ) : (
                  <>
                    <Plus size={15} />
                    <span>
                      {editingFirestoreId
                        ? 'Perbarui Lagu di Firestore'
                        : mp3File || coverUploadFile
                          ? 'Unggah File & Simpan ke Firestore'
                          : 'Publikasikan ke Katalog Bersama'}
                    </span>
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Firestore Tracks Management List */}
          <div className="rounded-2xl border border-white/[0.08] bg-[var(--bg-surface)] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-white">
                Lagu yang Dikelola di Cloud Firestore ({firestoreTracks.length})
              </h3>
              <span className="text-[11px] text-zinc-500 font-mono-tabular">
                + {tracks.length - firestoreTracks.length} lagu bawaan music.json
              </span>
            </div>

            {firestoreTracks.length === 0 ? (
              <p className="text-xs text-zinc-400">
                Belum ada lagu tambahan di Cloud Firestore. Saat ini katalog menampilkan{' '}
                {tracks.length} lagu bawaan dari <code className="text-zinc-200">music.json</code>.
              </p>
            ) : (
              <div className="divide-y divide-white/[0.06]">
                {firestoreTracks.map((t) => (
                  <div key={t.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                    <div className="min-w-0">
                      <p className="font-medium text-zinc-100 truncate">
                        {t.title} <span className="text-zinc-500 font-mono-tabular">({t.id})</span>
                      </p>
                      <p className="text-zinc-400 truncate">
                        {t.artist} · {t.album} · {t.year || '-'} ·{' '}
                        <span className="font-mono-tabular">{formatDuration(t.duration)}</span>
                        {t.audioPublicId && (
                          <span className="text-violet-300"> · Cloudinary</span>
                        )}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleLoadTrackForEdit(t)}
                        className="p-2 text-zinc-400 hover:text-violet-300 cursor-pointer"
                        aria-label={`Edit ${t.title}`}
                        title="Edit metadata atau ganti file audio/cover"
                      >
                        <Edit3 size={14} />
                      </button>
                      {confirmDeleteCloudId === t.id ? (
                        <>
                          <button
                            type="button"
                            disabled={savingFirestore}
                            onClick={() => void handleDeleteFirestoreTrack(t)}
                            className="rounded-lg bg-rose-600 px-2.5 py-1 text-white font-semibold cursor-pointer"
                          >
                            Hapus
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteCloudId(null)}
                            className="rounded-lg border border-white/10 px-2.5 py-1 text-zinc-300 cursor-pointer"
                          >
                            Batal
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteCloudId(t.id)}
                          className="p-2 text-zinc-500 hover:text-rose-400 cursor-pointer"
                          aria-label={`Hapus ${t.title}`}
                          title="Hapus lagu dan file terkait"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* 2. LIVE CATALOG HEALTH */}
      <section className="rounded-2xl border border-white/[0.08] bg-[var(--bg-surface)] p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <CheckCircle2 size={22} className="text-emerald-400 shrink-0" />
            <div>
              <h2 className="font-display text-lg font-semibold text-white">
                Status Validasi Katalog Pusat
              </h2>
              <p className="text-xs text-zinc-400 font-mono-tabular">
                Versi {catalog?.version || '1.0.0'} · {tracks.length} lagu aktif (
                {storageBreakdown.local} repo lokal, {storageBreakdown.external} URL eksternal,{' '}
                {storageBreakdown.cloud} Cloud Firestore)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void reloadCatalog()}
            className="inline-flex items-center gap-2 rounded-xl border border-white/12 bg-white/[0.04] px-4 py-2 text-xs font-medium text-zinc-200 hover:bg-white/[0.08] cursor-pointer self-start sm:self-auto"
          >
            <RefreshCw size={14} />
            <span>Muat Ulang Katalog</span>
          </button>
        </div>

        {catalogWarnings.length > 0 ? (
          <div className="mt-4 rounded-xl border border-amber-500/30 bg-amber-950/30 p-4 space-y-1.5">
            <p className="flex items-center gap-2 text-xs font-semibold text-amber-300">
              <AlertCircle size={14} />
              <span>Peringatan Validasi Katalog ({catalogWarnings.length})</span>
            </p>
            <ul className="list-disc list-inside text-xs text-amber-200/90 space-y-1">
              {catalogWarnings.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="mt-4 text-xs text-zinc-400">
            Seluruh entri lagu dari <code className="text-zinc-200">public/music.json</code> dan
            Cloud Firestore telah memenuhi skema wajib dan siap diputar secara publik.
          </p>
        )}
      </section>

      {/* 3. CATALOG ENTRY CONFIG & JSON GENERATOR */}
      <section className="rounded-2xl border border-white/[0.08] bg-[var(--bg-surface)] p-6 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-white">
              Konfigurasi Lagu &amp; Generator Entri JSON
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Isi detail lagu di sini untuk diterbitkan ke Cloud Firestore, GitHub, atau disalin ke{' '}
              <code className="text-zinc-200">public/music.json</code>.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500 cursor-pointer shrink-0"
          >
            {copied ? <Check size={14} /> : <Copy size={14} />}
            <span>{copied ? 'Tersalin' : 'Salin JSON'}</span>
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              {id: 'github-release', label: 'GitHub Releases (2 GB/file)'},
              {id: 'internet-archive', label: 'Internet Archive (Unlimited)'},
              {id: 'external-url', label: 'Multi-Repo / URL HTTPS'},
              {id: 'local', label: 'Repo Lokal (public/music/)'},
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setStorageMode(opt.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                storageMode === opt.id
                  ? 'bg-violet-600 text-white'
                  : 'border border-white/[0.08] bg-[#09090B] text-zinc-300 hover:bg-white/[0.06]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <label className="space-y-1">
            <span className="text-zinc-400">ID Unik (huruf, angka, - atau _)</span>
            <input
              type="text"
              value={id}
              onChange={(e) => setId(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-[#09090B] px-3 py-2 text-zinc-100 focus:border-violet-500 focus:outline-none"
            />
          </label>
          <label className="space-y-1">
            <span className="text-zinc-400">Judul Lagu</span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-[#09090B] px-3 py-2 text-zinc-100 focus:border-violet-500 focus:outline-none"
            />
          </label>
          <label className="space-y-1">
            <span className="text-zinc-400">Artis</span>
            <input
              type="text"
              value={artist}
              onChange={(e) => setArtist(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-[#09090B] px-3 py-2 text-zinc-100 focus:border-violet-500 focus:outline-none"
            />
          </label>
          <label className="space-y-1">
            <span className="text-zinc-400">Album</span>
            <input
              type="text"
              value={album}
              onChange={(e) => setAlbum(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-[#09090B] px-3 py-2 text-zinc-100 focus:border-violet-500 focus:outline-none"
            />
          </label>
          <label className="space-y-1">
            <span className="text-zinc-400">Genre</span>
            <input
              type="text"
              value={genre}
              onChange={(e) => setGenre(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-[#09090B] px-3 py-2 text-zinc-100 focus:border-violet-500 focus:outline-none"
            />
          </label>
          <label className="space-y-1">
            <span className="text-zinc-400">Durasi (detik)</span>
            <input
              type="number"
              min={1}
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-[#09090B] px-3 py-2 text-zinc-100 font-mono-tabular focus:border-violet-500 focus:outline-none"
            />
          </label>
          <label className="space-y-1">
            <span className="text-zinc-400">Nama File Cover atau URL HTTPS</span>
            <input
              type="text"
              value={coverFile}
              onChange={(e) => setCoverFile(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-[#09090B] px-3 py-2 text-zinc-100 focus:border-violet-500 focus:outline-none"
            />
          </label>
          {storageMode !== 'external-url' && (
            <label className="space-y-1">
              <span className="text-zinc-400">Nama File MP3</span>
              <input
                type="text"
                value={audioFile}
                onChange={(e) => setAudioFile(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-[#09090B] px-3 py-2 text-zinc-100 focus:border-violet-500 focus:outline-none"
              />
            </label>
          )}

          {storageMode === 'github-release' && (
            <>
              <label className="space-y-1">
                <span className="text-zinc-400">Repositori GitHub (username/repo)</span>
                <input
                  type="text"
                  value={ghRepo}
                  onChange={(e) => setGhRepo(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-[#09090B] px-3 py-2 text-zinc-100 focus:border-violet-500 focus:outline-none"
                />
              </label>
              <label className="space-y-1">
                <span className="text-zinc-400">Tag Release (mis. audio-vol-1)</span>
                <input
                  type="text"
                  value={ghTag}
                  onChange={(e) => setGhTag(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-[#09090B] px-3 py-2 text-zinc-100 focus:border-violet-500 focus:outline-none"
                />
              </label>
            </>
          )}

          {storageMode === 'internet-archive' && (
            <label className="space-y-1 sm:col-span-2">
              <span className="text-zinc-400">Identifier Item Internet Archive</span>
              <input
                type="text"
                value={iaIdentifier}
                onChange={(e) => setIaIdentifier(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-[#09090B] px-3 py-2 text-zinc-100 focus:border-violet-500 focus:outline-none"
              />
            </label>
          )}

          {storageMode === 'external-url' && (
            <label className="space-y-1 sm:col-span-2">
              <span className="text-zinc-400">URL Langsung Audio MP3 (HTTPS)</span>
              <input
                type="url"
                value={customAudioUrl}
                onChange={(e) => setCustomAudioUrl(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-[#09090B] px-3 py-2 text-zinc-100 focus:border-violet-500 focus:outline-none"
              />
            </label>
          )}
        </div>

        <pre className="overflow-x-auto rounded-xl border border-white/[0.08] bg-[#09090B] p-4 font-mono-tabular text-xs text-violet-200">
          {generatedSnippet}
        </pre>
      </section>

      {/* 4. LARGE ZERO-COST STORAGE OPTIONS */}
      <section className="rounded-2xl border border-white/[0.08] bg-[var(--bg-surface)] p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <Database size={20} className="text-blue-400" />
          <h2 className="font-display text-lg font-semibold text-white">
            Opsi Penyimpanan Audio Kapasitas Besar Gratis (Rp0 Tanpa Kartu Kredit)
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="rounded-xl border border-white/[0.08] bg-[#09090B] p-4 space-y-2">
            <p className="font-display text-sm font-semibold text-violet-300">
              1. GitHub Releases Assets
            </p>
            <p className="font-mono-tabular text-zinc-200">Hingga 2 GB / file · Tanpa batas total</p>
            <p className="text-zinc-400 leading-relaxed">
              Unggah file MP3 ke menu <strong>Releases</strong> di repositori publik GitHub Anda
              agar tidak membebani ukuran Git repo. Gratis Rp0 tanpa batas jumlah rilis.
            </p>
          </div>

          <div className="rounded-xl border border-white/[0.08] bg-[#09090B] p-4 space-y-2">
            <p className="font-display text-sm font-semibold text-blue-300">
              2. Internet Archive (archive.org)
            </p>
            <p className="font-mono-tabular text-zinc-200">Kapasitas Tidak Terbatas · Rp0</p>
            <p className="text-zinc-400 leading-relaxed">
              Arsip nirlaba gratis permanen untuk karya original, domain publik, atau lisensi Creative
              Commons. Mendukung streaming langsung MP3 lewat HTTPS.
            </p>
          </div>

          <div className="rounded-xl border border-white/[0.08] bg-[#09090B] p-4 space-y-2">
            <p className="font-display text-sm font-semibold text-zinc-100">
              3. Multi-Repo GitHub Pages
            </p>
            <p className="font-mono-tabular text-zinc-200">+1 GB gratis per repositori baru</p>
            <p className="text-zinc-400 leading-relaxed">
              Pecah koleksi ke beberapa repositori publik gratis (mis.{' '}
              <code>limpo-audio-vol-2</code>) dengan GitHub Pages aktif dan tautkan ke katalog
              utama.
            </p>
          </div>
        </div>
      </section>

      {/* 5. OPTIONAL GITHUB REPO SYNC (ADVANCED) */}
      <section className="rounded-2xl border border-white/[0.08] bg-[var(--bg-surface)] p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <FolderGit2 size={20} className="text-zinc-300" />
            <div>
              <h2 className="font-display text-base font-semibold text-white">
                Sinkronisasi Repositori GitHub (Opsional / Lanjutan)
              </h2>
              <p className="text-xs text-zinc-400">
                Untuk mengunggah berkas MP3 kecil (&le; 20 MB) atau commit langsung ke{' '}
                <code className="text-zinc-300">public/music.json</code> via GitHub Token.
              </p>
            </div>
          </div>
          {!session && (
            <button
              type="button"
              onClick={() => setShowGitHubSection((v) => !v)}
              className="rounded-xl border border-white/12 bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-zinc-200 hover:bg-white/[0.08] cursor-pointer self-start sm:self-auto"
            >
              {showGitHubSection ? 'Tutup Panel GitHub' : 'Buka Sinkronisasi GitHub'}
            </button>
          )}
        </div>

        {(showGitHubSection || session) && (
          <div className="pt-2 space-y-5 border-t border-white/[0.06]">
            {!session ? (
              <div className="space-y-4">
                {authError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-xl border border-rose-500/35 bg-rose-950/30 p-3.5 text-xs text-rose-200"
                  >
                    <AlertCircle size={16} className="shrink-0 text-rose-400 mt-0.5" />
                    <span>{authError}</span>
                  </div>
                )}

                <form
                  onSubmit={(e) => void handleGitHubLoginSubmit(e)}
                  className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs"
                >
                  <label className="space-y-1.5">
                    <span className="text-zinc-300 font-medium">Repositori GitHub (owner/repo)</span>
                    <input
                      type="text"
                      required
                      value={repoInput}
                      onChange={(e) => {
                        setRepoInput(e.target.value);
                        if (authError) clearAuthError();
                      }}
                      placeholder="username/limpos-music-player"
                      className="w-full rounded-xl border border-white/12 bg-[#09090B] px-3.5 py-2.5 text-sm text-zinc-100 focus:border-violet-500 focus:outline-none"
                    />
                  </label>

                  <label className="space-y-1.5">
                    <span className="text-zinc-300 font-medium">GitHub Personal Access Token</span>
                    <input
                      type="password"
                      required
                      autoComplete="off"
                      value={tokenInput}
                      onChange={(e) => {
                        setTokenInput(e.target.value);
                        if (authError) clearAuthError();
                      }}
                      placeholder="github_pat_... atau ghp_..."
                      className="w-full rounded-xl border border-white/12 bg-[#09090B] px-3.5 py-2.5 text-sm text-zinc-100 focus:border-violet-500 focus:outline-none"
                    />
                  </label>

                  <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3 pt-1">
                    <p className="text-[11px] text-zinc-500">
                      Token hanya disimpan di memori sesi aktif dan otomatis terhapus saat keluar.
                    </p>
                    <button
                      type="submit"
                      disabled={isAuthenticating || !tokenInput.trim() || !repoInput.trim()}
                      className="inline-flex items-center gap-2 rounded-xl border border-violet-500/40 bg-violet-600/20 px-4 py-2 text-xs font-semibold text-violet-200 hover:bg-violet-600/30 disabled:opacity-40 cursor-pointer"
                    >
                      {isAuthenticating ? (
                        <>
                          <Loader2 size={14} className="animate-spin" />
                          <span>Memverifikasi Token...</span>
                        </>
                      ) : (
                        <>
                          <KeyRound size={14} />
                          <span>Hubungkan GitHub</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </div>
            ) : (
              <div className="space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-emerald-500/30 bg-emerald-950/15 p-4">
                  <div className="flex items-center gap-3 min-w-0">
                    {session.avatarUrl ? (
                      <img
                        src={session.avatarUrl}
                        alt={session.userLogin}
                        referrerPolicy="no-referrer"
                        className="h-10 w-10 rounded-full border border-white/15 shrink-0 object-cover"
                      />
                    ) : (
                      <div className="h-10 w-10 rounded-full bg-violet-600/30 flex items-center justify-center text-white font-bold text-xs">
                        {session.userLogin.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate">
                        {session.userName}{' '}
                        <span className="text-xs text-emerald-400 font-normal">
                          · {session.permissionRole} GitHub
                        </span>
                      </p>
                      <p className="text-xs text-zinc-400 font-mono-tabular truncate">
                        @{session.userLogin} · {session.repoSlug} ({session.branch})
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void loadRemoteCatalog()}
                      disabled={loadingRemote}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-white/[0.08] cursor-pointer"
                    >
                      <RefreshCw size={13} className={loadingRemote ? 'animate-spin' : ''} />
                      <span>Sinkronkan</span>
                    </button>
                    <button
                      type="button"
                      onClick={logoutAdmin}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-500/20 cursor-pointer"
                    >
                      <LogOut size={13} />
                      <span>Putuskan</span>
                    </button>
                  </div>
                </div>

                {remoteError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-xl border border-rose-500/35 bg-rose-950/30 p-3.5 text-xs text-rose-200"
                  >
                    <AlertCircle size={16} className="shrink-0 text-rose-400 mt-0.5" />
                    <span>{remoteError}</span>
                  </div>
                )}

                <form
                  onSubmit={(e) => void handlePublishTrackToGitHub(e)}
                  className="rounded-xl border border-white/[0.08] bg-[#09090B] p-4 space-y-4"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <label className="space-y-1 rounded-xl border border-dashed border-white/15 bg-[var(--bg-surface)] p-3 cursor-pointer hover:border-violet-500/50">
                      <span className="flex items-center gap-2 font-medium text-zinc-200">
                        <Upload size={14} className="text-violet-400" />
                        <span>Unggah File MP3 ke Repo (Opsional, maks. 20 MB)</span>
                      </span>
                      <input
                        type="file"
                        accept="audio/mpeg,.mp3"
                        onChange={(e) => {
                          const f = e.target.files?.[0] || null;
                          setMp3File(f);
                          if (f) {
                            setStorageMode('local');
                            setAudioFile(f.name);
                          }
                        }}
                        className="block w-full text-zinc-400 file:mr-3 file:rounded-lg file:border-0 file:bg-violet-600/20 file:px-3 file:py-1 file:text-xs file:font-medium file:text-violet-300"
                      />
                    </label>

                    <label className="space-y-1 rounded-xl border border-dashed border-white/15 bg-[var(--bg-surface)] p-3 cursor-pointer hover:border-blue-500/50">
                      <span className="flex items-center gap-2 font-medium text-zinc-200">
                        <Upload size={14} className="text-blue-400" />
                        <span>Unggah Gambar Sampul ke Repo (Opsional)</span>
                      </span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(e) => {
                          const f = e.target.files?.[0] || null;
                          setCoverUploadFile(f);
                          if (f) {
                            setCoverFile(f.name);
                          }
                        }}
                        className="block w-full text-zinc-400 file:mr-3 file:rounded-lg file:border-0 file:bg-blue-600/20 file:px-3 file:py-1 file:text-xs file:font-medium file:text-blue-300"
                      />
                    </label>
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={publishing}
                      className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500 disabled:opacity-40 cursor-pointer"
                    >
                      {publishing ? (
                        <>
                          <Loader2 size={14} className="animate-spin" />
                          <span>Menyimpan ke GitHub...</span>
                        </>
                      ) : (
                        <>
                          <Plus size={14} />
                          <span>Commit ke public/music.json</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-zinc-200">
                      Lagu di public/music.json ({remoteTracks.length})
                    </span>
                    {remoteSha && (
                      <span className="font-mono-tabular text-zinc-500">
                        SHA: {remoteSha.slice(0, 7)}
                      </span>
                    )}
                  </div>
                  {loadingRemote ? (
                    <p className="text-xs text-zinc-400">Membaca public/music.json...</p>
                  ) : (
                    <div className="divide-y divide-white/[0.06]">
                      {remoteTracks.map((t) => (
                        <div
                          key={t.id}
                          className="flex items-center justify-between gap-3 py-2 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-medium text-zinc-100 truncate">
                              {t.title}{' '}
                              <span className="text-zinc-500 font-mono-tabular">({t.id})</span>
                            </p>
                            <p className="text-zinc-400 truncate">
                              {t.artist} · {t.album}
                            </p>
                          </div>
                          {confirmDeleteId === t.id ? (
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                disabled={publishing}
                                onClick={() => void handleDeleteRemoteTrack(t.id, t.title)}
                                className="rounded-lg bg-rose-600 px-2.5 py-1 text-white font-semibold cursor-pointer"
                              >
                                Hapus
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="rounded-lg border border-white/10 px-2.5 py-1 text-zinc-300 cursor-pointer"
                              >
                                Batal
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(t.id)}
                              className="p-1.5 text-zinc-500 hover:text-rose-400 cursor-pointer shrink-0"
                              aria-label={`Hapus ${t.title} dari GitHub`}
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
