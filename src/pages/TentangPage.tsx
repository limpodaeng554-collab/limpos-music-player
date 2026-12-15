import React from 'react';
import {Keyboard, ShieldCheck, Sparkles} from 'lucide-react';
import {useLibrary} from '../context/LibraryContext';
import {PageId} from '../types/music';
import {APP_VERSION} from '../utils/catalog';

interface TentangPageProps {
  onNavigate: (page: PageId) => void;
}

export const TentangPage: React.FC<TentangPageProps> = ({onNavigate}) => {
  const {siteBranding} = useLibrary();
  const shortcuts = [
    {key: 'Spasi', action: 'Putar / Jeda lagu yang aktif'},
    {key: 'Panah Kanan / Kiri', action: 'Maju atau mundur 5 detik'},
    {key: 'Shift + Panah Kanan / Kiri', action: 'Lagu berikutnya / sebelumnya'},
    {key: 'M', action: 'Bisukan / bunyikan suara (Mute)'},
    {key: 'S', action: 'Aktifkan / matikan mode acak (Shuffle)'},
    {key: 'R', action: 'Ubah mode ulang (Mati / Semua / Satu Lagu)'},
    {key: '/', action: 'Fokus langsung ke pencarian musik'},
  ];

  return (
    <div className="space-y-2 max-w-3xl">
      <div className="pb-6 border-b border-white/[0.07]">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
          Tentang {siteBranding.siteName}
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          Versi {APP_VERSION} · {siteBranding.footerNote}
        </p>
      </div>

      <section className="py-6 border-b border-white/[0.07] space-y-5">
        <h2 className="font-display text-base font-semibold text-white">
          Konsep &amp; Arsitektur Tanpa Biaya (Rp0)
        </h2>
        <p className="text-sm leading-relaxed text-zinc-300">
          LIMPO&apos;S MUSIC PLAYER dirancang sebagai pemutar musik web modern dengan satu
          perpustakaan musik pusat yang dapat diakses seluruh pengunjung secara gratis tanpa biaya
          langganan dan tanpa iklan. Playlist pribadi, lagu favorit, preferensi tema, dan riwayat
          pemutaran tersimpan secara lokal di perangkat Anda menggunakan IndexedDB.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-2">
          <div>
            <ShieldCheck size={17} className="text-violet-400" />
            <p className="mt-2 text-sm font-semibold text-white">Privasi Terjaga</p>
            <p className="mt-1 text-xs text-zinc-400 leading-relaxed">
              Playlist pribadi tidak dikirim ke server dan tersimpan aman di perangkat Anda.
            </p>
          </div>
          <div>
            <Sparkles size={17} className="text-violet-400" />
            <p className="mt-2 text-sm font-semibold text-white">Dukungan PWA</p>
            <p className="mt-1 text-xs text-zinc-400 leading-relaxed">
              Dapat dipasang di ponsel maupun desktop dengan sinkronisasi pembaruan otomatis.
            </p>
          </div>
          <div>
            <Keyboard size={17} className="text-violet-400" />
            <p className="mt-2 text-sm font-semibold text-white">Kontrol Cepat</p>
            <p className="mt-1 text-xs text-zinc-400 leading-relaxed">
              Mendukung pintasan keyboard desktop serta integrasi kontrol media sistem operasi.
            </p>
          </div>
        </div>
      </section>

      <section className="py-6 border-b border-white/[0.07]">
        <h2 className="font-display text-base font-semibold text-white mb-4">Pintasan Keyboard</h2>
        <div className="divide-y divide-white/[0.06]">
          {shortcuts.map((s) => (
            <div key={s.key} className="flex items-center justify-between gap-4 py-2.5 text-sm">
              <span className="text-zinc-300">{s.action}</span>
              <kbd className="rounded-md border border-white/[0.12] bg-white/[0.03] px-2.5 py-1 font-mono-tabular text-xs text-zinc-200 shrink-0">
                {s.key}
              </kbd>
            </div>
          ))}
        </div>
      </section>

      <section className="py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-semibold text-white">
            Pengelola Katalog &amp; Administrator
          </h2>
          <p className="mt-1 text-xs text-zinc-400">
            Kelola katalog musik, sampul album, dan identitas aplikasi melalui panel Admin.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('admin')}
          className="rounded-lg border border-white/[0.12] bg-white/[0.04] px-4 py-2 text-xs font-medium text-zinc-200 hover:bg-white/[0.08] whitespace-nowrap shrink-0 cursor-pointer"
        >
          Buka Panel Admin
        </button>
      </section>
    </div>
  );
};
