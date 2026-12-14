import React, {useEffect, useRef, useState} from 'react';
import {
  Download,
  HardDrive,
  Palette,
  RotateCcw,
  ShieldCheck,
  Sliders,
  Smartphone,
  Upload,
} from 'lucide-react';
import {useLibrary} from '../context/LibraryContext';
import {usePlayer} from '../context/PlayerContext';
import {ThemePreset} from '../types/music';
import {APP_VERSION} from '../utils/catalog';
import {getStorageUsage, requestPersistentStorage} from '../utils/indexedDb';
import {PWAInstallButton} from '../components/PWAInstallButton';

export const PengaturanPage: React.FC = () => {
  const {
    settings,
    updateAppSettings,
    playlists,
    favoriteIds,
    history,
    exportBackupJson,
    importBackupJson,
    resetLocalStorage,
    clearHistoryList,
    showToast,
  } = useLibrary();
  const {volume, setVolume} = usePlayer();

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
    <div className="space-y-8 max-w-4xl">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">Pengaturan</h1>
        <p className="mt-1 text-sm text-zinc-400">
          Sesuaikan tampilan tema, perilaku pemutar audio, instalasi PWA, dan penyimpanan lokal
          perangkat Anda.
        </p>
      </div>

      {/* Theme Selection */}
      <section className="rounded-2xl border border-white/[0.08] bg-[var(--bg-surface)] p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <Palette size={19} className="text-violet-400" />
          <h2 className="font-display text-lg font-semibold text-white">Tema Tampilan</h2>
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
                    : 'border-white/[0.08] bg-[#09090B] hover:border-white/20'
                }`}
              >
                <div className={`h-6 w-full rounded-md bg-gradient-to-r ${t.swatch}`} />
                <p className="mt-3 text-sm font-semibold text-white">{t.name}</p>
                <p className="mt-1 text-xs text-zinc-400 leading-relaxed">{t.desc}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Audio & Keyboard Settings */}
      <section className="rounded-2xl border border-white/[0.08] bg-[var(--bg-surface)] p-6 space-y-5">
        <div className="flex items-center gap-2.5">
          <Sliders size={19} className="text-blue-400" />
          <h2 className="font-display text-lg font-semibold text-white">Pemutar &amp; Kontrol</h2>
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

      {/* PWA Install */}
      <section className="rounded-2xl border border-white/[0.08] bg-[var(--bg-surface)] p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <Smartphone size={19} className="text-violet-400" />
          <h2 className="font-display text-lg font-semibold text-white">
            Aplikasi Web Progresif (PWA)
          </h2>
        </div>
        <p className="text-xs text-zinc-400 leading-relaxed">
          Pasang LIMPO&apos;S MUSIC PLAYER ke layar utama ponsel atau desktop Anda. Service Worker
          hanya menyimpan aset antarmuka aplikasi (bukan seluruh file MP3) agar ruang penyimpanan
          perangkat tetap hemat.
        </p>
        <div>
          <PWAInstallButton variant="settings" />
        </div>
      </section>

      {/* Local Storage & IndexedDB Management */}
      <section className="rounded-2xl border border-white/[0.08] bg-[var(--bg-surface)] p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <HardDrive size={19} className="text-blue-400" />
            <h2 className="font-display text-lg font-semibold text-white">
              Kapasitas Penyimpanan Lokal (IndexedDB)
            </h2>
          </div>

          {storageInfo.persisted === false && (
            <button
              type="button"
              onClick={() => void handleEnablePersistentStorage()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-violet-500/40 bg-violet-600/15 px-3.5 py-2 text-xs font-semibold text-violet-300 hover:bg-violet-600/25 cursor-pointer self-start sm:self-auto"
            >
              <ShieldCheck size={14} />
              <span>Aktifkan Penyimpanan Persisten</span>
            </button>
          )}
          {storageInfo.persisted === true && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400">
              <ShieldCheck size={14} />
              <span>Mode Persisten Aktif (Anti-Hapus Otomatis)</span>
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
          <div className="rounded-xl border border-white/[0.06] bg-[#09090B] p-3">
            <p className="text-zinc-400">Playlist Lokal</p>
            <p className="mt-1 font-display text-lg font-bold text-white font-mono-tabular">
              {playlists.length}
            </p>
          </div>
          <div className="rounded-xl border border-white/[0.06] bg-[#09090B] p-3">
            <p className="text-zinc-400">Lagu Favorit</p>
            <p className="mt-1 font-display text-lg font-bold text-white font-mono-tabular">
              {favoriteIds.size}
            </p>
          </div>
          <div className="rounded-xl border border-white/[0.06] bg-[#09090B] p-3">
            <p className="text-zinc-400">Riwayat (Maks 500)</p>
            <p className="mt-1 font-display text-lg font-bold text-white font-mono-tabular">
              {history.length}
            </p>
          </div>
          <div className="rounded-xl border border-white/[0.06] bg-[#09090B] p-3">
            <p className="text-zinc-400">Ruang Terpakai</p>
            <p className="mt-1 font-display text-sm font-bold text-white font-mono-tabular">
              {formatBytes(storageInfo.usageBytes)}
            </p>
          </div>
          <div className="rounded-xl border border-white/[0.06] bg-[#09090B] p-3 col-span-2 sm:col-span-1">
            <p className="text-zinc-400">Total Kuota Gratis</p>
            <p className="mt-1 font-display text-sm font-bold text-violet-300 font-mono-tabular">
              {formatBytes(storageInfo.quotaBytes)}
            </p>
          </div>
        </div>

        {storageInfo.quotaBytes !== null && (
          <div className="space-y-1.5">
            <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-violet-500 to-blue-500"
                style={{width: `${Math.max(1, usagePercent)}%`}}
              />
            </div>
            <p className="text-[11px] text-zinc-500 font-mono-tabular">
              Kuota penyimpanan peramban dialokasikan otomatis sesuai ruang bebas perangkat Anda
              dengan biaya Rp0.
            </p>
          </div>
        )}

        {/* Export / Import Backup JSON */}
        <div className="flex flex-wrap items-center gap-3 border-t border-white/[0.06] pt-4">
          <button
            type="button"
            onClick={() => void handleExportBackup()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.04] px-4 py-2 text-xs font-medium text-zinc-200 hover:bg-white/[0.08] cursor-pointer"
          >
            <Download size={14} />
            <span>Ekspor Cadangan (JSON)</span>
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
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.04] px-4 py-2 text-xs font-medium text-zinc-200 hover:bg-white/[0.08] cursor-pointer"
          >
            <Upload size={14} />
            <span>Impor Cadangan (JSON)</span>
          </button>

          <button
            type="button"
            onClick={() => void clearHistoryList()}
            disabled={history.length === 0}
            className="rounded-xl border border-white/12 px-4 py-2 text-xs font-medium text-zinc-200 hover:bg-white/[0.06] disabled:opacity-40 cursor-pointer"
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
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 px-4 py-2 text-xs font-medium text-rose-300 hover:bg-rose-500/10 cursor-pointer"
            >
              <RotateCcw size={13} />
              <span>Reset Semua Data Lokal</span>
            </button>
          )}
        </div>
      </section>

      <p className="text-xs text-zinc-500 font-mono-tabular">
        LIMPO&apos;S MUSIC PLAYER · Versi {APP_VERSION} · Shared Music Library Zero-Cost Edition
      </p>
    </div>
  );
};
