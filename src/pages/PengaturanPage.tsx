import React, {useEffect, useRef, useState} from 'react';
import {
  CheckCircle2,
  Download,
  HardDrive,
  Image as ImageIcon,
  Palette,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sliders,
  Smartphone,
  Upload,
} from 'lucide-react';
import {ArtworkImage} from '../components/ArtworkImage';
import {useAdminAuth} from '../context/AdminAuthContext';
import {useLibrary} from '../context/LibraryContext';
import {usePlayer} from '../context/PlayerContext';
import {ThemePreset} from '../types/music';
import {APP_VERSION, resolveAssetUrl} from '../utils/catalog';
import {getStorageUsage, requestPersistentStorage} from '../utils/indexedDb';
import {
  applyAppUpdate,
  checkForAppUpdate,
  forceReloadApp,
  usePWAUpdate,
} from '../utils/pwaUpdater';
import {PWAInstallButton} from '../components/PWAInstallButton';

interface PengaturanPageProps {
  onOpenBrandingSettings?: () => void;
}

export const PengaturanPage: React.FC<PengaturanPageProps> = ({onOpenBrandingSettings}) => {
  const {
    settings,
    updateAppSettings,
    siteBranding,
    playlists,
    favoriteIds,
    history,
    exportBackupJson,
    importBackupJson,
    resetLocalStorage,
    clearHistoryList,
    reloadCatalog,
    showToast,
  } = useLibrary();
  const {isFirebaseAdmin} = useAdminAuth();
  const {volume, setVolume} = usePlayer();
  const pwaUpdate = usePWAUpdate();

  const [storageInfo, setStorageInfo] = useState<{
    usageBytes: number | null;
    quotaBytes: number | null;
    persisted: boolean | null;
  }>({usageBytes: null, quotaBytes: null, persisted: null});
  const [confirmReset, setConfirmReset] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const refreshStorage = () => {
    void getStorageUsage().then(setStorageInfo);
  };

  useEffect(() => {
    refreshStorage();
  }, [playlists.length, favoriteIds.size, history.length]);

  const formatBytes = (bytes: number | null) => {
    if (bytes === null) return 'Tidak tersedia';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  };

  const handleEnablePersistentStorage = async () => {
    const granted = await requestPersistentStorage();
    refreshStorage();
    showToast(
      granted
        ? 'Penyimpanan persisten diaktifkan untuk kuota maksimal perangkat.'
        : 'Peramban belum mengizinkan mode persisten otomatis (tetap aman di IndexedDB).',
    );
  };

  const handleExportBackup = async () => {
    const json = await exportBackupJson();
    const blob = new Blob([json], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `limpo-music-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('Cadangan playlist & favorit berhasil diunduh.');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      await importBackupJson(text);
      refreshStorage();
    } catch {
      showToast('Gagal mengimpor file cadangan. Pastikan format JSON valid.');
    } finally {
      e.target.value = '';
    }
  };

  const themes: {id: ThemePreset; name: string; desc: string; swatch: string}[] = [
    {
      id: 'obsidian-violet',
      name: 'Obsidian Ungu (Standar)',
      desc: 'Hitam pekat dengan aksen ungu dan biru elektrik.',
      swatch: 'from-[#09090B] via-[#8B5CF6] to-[#2563EB]',
    },
    {
      id: 'midnight-electric',
      name: 'Biru Elektrik Malam',
      desc: 'Latar biru gelap mendalam dengan aksen biru elektrik cerah.',
      swatch: 'from-[#050814] via-[#3B82F6] to-[#7C3AED]',
    },
    {
      id: 'oled-pure',
      name: 'Hitam OLED Murni',
      desc: 'Kontras hitam murni #000000 hemat daya untuk layar AMOLED.',
      swatch: 'from-[#000000] via-[#A78BFA] to-[#38BDF8]',
    },
  ];

  const usagePercent =
    storageInfo.usageBytes !== null &&
    storageInfo.quotaBytes !== null &&
    storageInfo.quotaBytes > 0
      ? Math.min(100, (storageInfo.usageBytes / storageInfo.quotaBytes) * 100)
      : 0;

  return (
    <div className="space-y-2 max-w-3xl">
      <div className="pb-6 border-b border-white/[0.07]">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">Pengaturan</h1>
        <p className="mt-1 text-sm text-zinc-400">
          Sesuaikan tampilan tema, banner, ikon, pemutar audio, pembaruan PWA, dan penyimpanan
          lokal perangkat Anda.
        </p>
      </div>

      {/* Site Banner, Icon & Branding Summary */}
      <section className="py-6 border-b border-white/[0.07] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ImageIcon size={18} className="text-violet-400" />
            <div>
              <h2 className="font-display text-base font-semibold text-white">
                Banner, Ikon &amp; Identitas Situs
              </h2>
              <p className="text-xs text-zinc-400">
                Dikelola oleh Administrator untuk tampilan beranda dan identitas aplikasi publik.
              </p>
            </div>
          </div>
          {onOpenBrandingSettings && (
            <button
              type="button"
              onClick={onOpenBrandingSettings}
              className="inline-flex items-center gap-2 rounded-lg border border-white/[0.12] bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-zinc-200 hover:bg-white/[0.08] whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer"
            >
              <span>
                {isFirebaseAdmin
                  ? 'Kelola Banner & Ikon'
                  : 'Masuk Admin untuk Mengubah'}
              </span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center rounded-xl border border-white/[0.07] bg-[var(--bg-surface)] p-4">
          <div className="sm:col-span-5 relative h-24 overflow-hidden rounded-lg border border-white/10">
            <ArtworkImage
              src={siteBranding.bannerUrl}
              alt={siteBranding.siteName}
              className="h-full w-full object-cover"
              iconSize={24}
            />
          </div>
          <div className="sm:col-span-7 flex items-center gap-3.5 min-w-0">
            <img
              src={
                (siteBranding.iconUrl && resolveAssetUrl(siteBranding.iconUrl)) || './icon.svg'
              }
              alt={`Ikon ${siteBranding.siteName}`}
              referrerPolicy="no-referrer"
              className="h-12 w-12 rounded-xl object-cover border border-white/15 bg-[#140E26] shrink-0"
            />
            <div className="min-w-0 space-y-1">
              <p className="text-sm font-semibold text-white truncate">{siteBranding.siteName}</p>
              <p className="text-xs text-zinc-400 truncate">{siteBranding.libraryName}</p>
              <p className="text-[11px] text-zinc-500 truncate">{siteBranding.heroTitle}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Theme Selection */}
      <section className="py-6 border-b border-white/[0.07] space-y-4">
        <div className="flex items-center gap-2.5">
          <Palette size={18} className="text-violet-400" />
          <h2 className="font-display text-base font-semibold text-white">Tema Tampilan</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          {themes.map((t) => {
            const active = settings.theme === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => void updateAppSettings({theme: t.id})}
                className={`flex flex-col items-start rounded-xl border p-4 text-left transition-colors cursor-pointer ${
                  active
                    ? 'border-violet-500 bg-violet-500/10'
                    : 'border-white/[0.08] bg-[var(--bg-surface)] hover:border-white/20'
                }`}
              >
                <div className={`h-5 w-full rounded-md bg-gradient-to-r ${t.swatch}`} />
                <p className="mt-3 text-sm font-semibold text-white">{t.name}</p>
                <p className="mt-1 text-xs text-zinc-400 leading-relaxed">{t.desc}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Audio & Keyboard Settings */}
      <section className="py-6 border-b border-white/[0.07] space-y-5">
        <div className="flex items-center gap-2.5">
          <Sliders size={18} className="text-violet-400" />
          <h2 className="font-display text-base font-semibold text-white">Pemutar &amp; Kontrol</h2>
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-zinc-100">Putar otomatis lagu berikutnya</p>
              <p className="text-xs text-zinc-400">
                Melanjutkan ke lagu berikutnya di antrean setelah lagu selesai.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.autoPlayNext}
              onClick={() => void updateAppSettings({autoPlayNext: !settings.autoPlayNext})}
              className={`relative h-7 w-12 shrink-0 rounded-full transition-colors cursor-pointer ${
                settings.autoPlayNext ? 'bg-violet-600' : 'bg-white/15'
              }`}
            >
              <span
                className={`block h-5 w-5 rounded-full bg-white transition-transform ${
                  settings.autoPlayNext ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          <div className="flex items-center justify-between gap-4 border-t border-white/[0.06] pt-4">
            <div>
              <p className="text-sm font-medium text-zinc-100">Aktifkan pintasan keyboard</p>
              <p className="text-xs text-zinc-400">
                Spasi untuk Putar/Jeda, Panah untuk Seek, M/S/R untuk kontrol cepat.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.keyboardShortcuts}
              onClick={() =>
                void updateAppSettings({keyboardShortcuts: !settings.keyboardShortcuts})
              }
              className={`relative h-7 w-12 shrink-0 rounded-full transition-colors cursor-pointer ${
                settings.keyboardShortcuts ? 'bg-violet-600' : 'bg-white/15'
              }`}
            >
              <span
                className={`block h-5 w-5 rounded-full bg-white transition-transform ${
                  settings.keyboardShortcuts ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          <div className="border-t border-white/[0.06] pt-4">
            <div className="flex items-center justify-between text-sm mb-2">
              <span className="font-medium text-zinc-100">Volume Bawaan</span>
              <span className="font-mono-tabular text-xs text-zinc-400">
                {Math.round(volume * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              aria-label="Volume bawaan"
              className="w-full max-w-sm accent-violet-500 h-1.5 rounded-lg bg-white/15 cursor-pointer"
            />
          </div>
        </div>
      </section>

      {/* PWA Install & Auto-Update */}
      <section className="py-6 border-b border-white/[0.07] space-y-4">
        <div className="flex items-center gap-2.5">
          <Smartphone size={18} className="text-violet-400" />
          <h2 className="font-display text-base font-semibold text-white">
            Aplikasi Web Progresif (PWA) &amp; Pembaruan
          </h2>
        </div>
        <p className="text-xs text-zinc-400 leading-relaxed">
          Pasang LIMPO&apos;S MUSIC PLAYER ke layar utama ponsel atau desktop Anda. Aplikasi
          otomatis memeriksa pembaruan tampilan serta menyinkronkan katalog lagu dan banner secara
          real-time.
        </p>

        <div>
          <PWAInstallButton variant="settings" />
        </div>

        <div className="rounded-xl border border-white/[0.07] bg-[var(--bg-surface)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 text-xs font-medium text-emerald-400">
              <CheckCircle2 size={14} />
              <span>Pembaruan Otomatis &amp; Sinkronisasi Langsung Aktif</span>
            </div>
            <p className="text-xs text-zinc-400">
              {pwaUpdate.statusMessage ||
                'Perubahan lagu, banner, ikon, dan pembaruan aplikasi otomatis diterapkan saat tersedia.'}
            </p>
            <p className="text-[11px] text-zinc-500 font-mono-tabular">
              Versi Aplikasi: v{APP_VERSION}
              {pwaUpdate.lastCheckedAt
                ? ` · Terakhir diperiksa ${new Date(pwaUpdate.lastCheckedAt).toLocaleTimeString('id-ID')}`
                : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {(pwaUpdate.needRefresh || pwaUpdate.pendingReload) && (
              <button
                type="button"
                onClick={() => void applyAppUpdate()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-500 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RefreshCw size={14} />
                <span>Terapkan Pembaruan</span>
              </button>
            )}
            <button
              type="button"
              disabled={pwaUpdate.checking}
              onClick={async () => {
                const [result] = await Promise.all([
                  checkForAppUpdate(),
                  reloadCatalog(),
                ]);
                showToast(result.message);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 px-3.5 py-2 text-xs font-medium text-white disabled:opacity-50 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <RefreshCw size={14} className={pwaUpdate.checking ? 'animate-spin' : ''} />
              <span>{pwaUpdate.checking ? 'Memeriksa...' : 'Perbarui Aplikasi'}</span>
            </button>
            <button
              type="button"
              onClick={() => forceReloadApp()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.1] bg-white/[0.03] px-3.5 py-2 text-xs font-medium text-zinc-200 hover:bg-white/[0.07] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <span>Muat Ulang Paksa</span>
            </button>
          </div>
        </div>
      </section>

      {/* Local Storage & IndexedDB Management */}
      <section className="py-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <HardDrive size={18} className="text-violet-400" />
            <h2 className="font-display text-base font-semibold text-white">
              Penyimpanan Lokal (IndexedDB)
            </h2>
          </div>

          {storageInfo.persisted === false && (
            <button
              type="button"
              onClick={() => void handleEnablePersistentStorage()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.12] bg-white/[0.03] px-3.5 py-2 text-xs font-medium text-zinc-200 hover:bg-white/[0.07] cursor-pointer self-start sm:self-auto"
            >
              <ShieldCheck size={14} />
              <span>Aktifkan Penyimpanan Persisten</span>
            </button>
          )}
          {storageInfo.persisted === true && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400">
              <ShieldCheck size={14} />
              <span>Mode Persisten Aktif</span>
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 border-y border-white/[0.06] divide-y sm:divide-y-0 sm:divide-x divide-white/[0.06] text-xs">
          <div className="py-3 sm:px-3 first:sm:pl-0">
            <p className="text-zinc-500">Playlist Lokal</p>
            <p className="mt-1 font-display text-lg font-semibold text-white font-mono-tabular">
              {playlists.length}
            </p>
          </div>
          <div className="py-3 sm:px-3">
            <p className="text-zinc-500">Lagu Favorit</p>
            <p className="mt-1 font-display text-lg font-semibold text-white font-mono-tabular">
              {favoriteIds.size}
            </p>
          </div>
          <div className="py-3 sm:px-3">
            <p className="text-zinc-500">Riwayat</p>
            <p className="mt-1 font-display text-lg font-semibold text-white font-mono-tabular">
              {history.length}
            </p>
          </div>
          <div className="py-3 sm:px-3">
            <p className="text-zinc-500">Terpakai</p>
            <p className="mt-1 font-display text-sm font-semibold text-white font-mono-tabular">
              {formatBytes(storageInfo.usageBytes)}
            </p>
          </div>
          <div className="py-3 sm:px-3 col-span-2 sm:col-span-1">
            <p className="text-zinc-500">Kuota</p>
            <p className="mt-1 font-display text-sm font-semibold text-violet-300 font-mono-tabular">
              {formatBytes(storageInfo.quotaBytes)}
            </p>
          </div>
        </div>

        {storageInfo.quotaBytes !== null && (
          <div className="space-y-1.5">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
              <div
                className="h-full rounded-full bg-violet-500"
                style={{width: `${Math.max(1, usagePercent)}%`}}
              />
            </div>
            <p className="text-[11px] text-zinc-500 font-mono-tabular">
              Kuota penyimpanan peramban dialokasikan otomatis sesuai ruang bebas perangkat Anda.
            </p>
          </div>
        )}

        {/* Export / Import Backup JSON */}
        <div className="flex flex-wrap items-center gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => void handleExportBackup()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.1] bg-white/[0.03] px-3.5 py-2 text-xs font-medium text-zinc-200 hover:bg-white/[0.07] cursor-pointer"
          >
            <Download size={14} />
            <span>Ekspor Cadangan</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={(e) => void handleImportFile(e)}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.1] bg-white/[0.03] px-3.5 py-2 text-xs font-medium text-zinc-200 hover:bg-white/[0.07] cursor-pointer"
          >
            <Upload size={14} />
            <span>Impor Cadangan</span>
          </button>

          <button
            type="button"
            onClick={() => void clearHistoryList()}
            disabled={history.length === 0}
            className="rounded-lg border border-white/[0.1] px-3.5 py-2 text-xs font-medium text-zinc-200 hover:bg-white/[0.06] disabled:opacity-40 cursor-pointer"
          >
            Bersihkan Riwayat
          </button>

          {confirmReset ? (
            <div className="flex items-center gap-2">
              <span className="text-xs text-rose-300">
                Hapus semua playlist, favorit, &amp; riwayat?
              </span>
              <button
                type="button"
                onClick={() => {
                  void resetLocalStorage();
                  setConfirmReset(false);
                }}
                className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-500 cursor-pointer"
              >
                Ya, Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-zinc-300 cursor-pointer"
              >
                Batal
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 px-3.5 py-2 text-xs font-medium text-rose-300 hover:bg-rose-500/10 cursor-pointer"
            >
              <RotateCcw size={13} />
              <span>Reset Data Lokal</span>
            </button>
          )}
        </div>
      </section>

      <p className="pt-4 text-xs text-zinc-500 font-mono-tabular">
        {siteBranding.siteName} · Versi {APP_VERSION} · {siteBranding.footerNote}
      </p>
    </div>
  );
};
