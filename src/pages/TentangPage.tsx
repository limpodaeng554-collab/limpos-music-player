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
    <div className="space-y-8 max-w-4xl">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
          Tentang {siteBranding.siteName}
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          Versi {APP_VERSION} · {siteBranding.footerNote}
        </p>
      </div>

      <section className="rounded-2xl border border-white/[0.08] bg-[var(--bg-surface)] p-6 space-y-4">
        <h2 className="font-display text-lg font-semibold text-white">
          Konsep &amp; Arsitektur Tanpa Biaya (Rp0)
        </h2>
        <p className="text-sm leading-relaxed text-zinc-300">
          LIMPO&apos;S MUSIC PLAYER dirancang sebagai pemutar musik web modern dengan satu
          perpustakaan musik pusat yang dapat diakses seluruh pengunjung secara gratis tanpa biaya
          server, tanpa langganan, dan tanpa iklan. Seluruh katalog lagu dibaca dari berkas{' '}
          <code className="text-violet-300">music.json</code>, sedangkan playlist pribadi, lagu
          favorit, preferensi tema, dan riwayat pemutaran disimpan secara lokal di peramban
          pengguna menggunakan IndexedDB.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
          <div className="rounded-xl border border-white/[0.06] bg-[#09090B] p-4">
            <ShieldCheck size={18} className="text-violet-400" />
            <p className="mt-2 text-sm font-semibold text-white">Privasi Terjaga</p>
            <p className="mt-1 text-xs text-zinc-400 leading-relaxed">
              Playlist pribadi tidak dikirim ke server mana pun dan tersimpan aman di perangkat Anda.
            </p>
          </div>
          <div className="rounded-xl border border-white/[0.06] bg-[#09090B] p-4">
            <Sparkles size={18} className="text-blue-400" />
            <p className="mt-2 text-sm font-semibold text-white">Hosting Publik Gratis</p>
            <p className="mt-1 text-xs text-zinc-400 leading-relaxed">
              Dibangun sebagai aplikasi web statis dengan dukungan GitHub Pages dan PWA.
            </p>
          </div>
          <div className="rounded-xl border border-white/[0.06] bg-[#09090B] p-4">
            <Keyboard size={18} className="text-violet-300" />
            <p className="mt-2 text-sm font-semibold text-white">Kontrol Cepat</p>
            <p className="mt-1 text-xs text-zinc-400 leading-relaxed">
              Mendukung pintasan keyboard desktop serta integrasi kontrol media sistem operasi.
            </p>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-white/[0.08] bg-[var(--bg-surface)] p-6">
        <h2 className="font-display text-lg font-semibold text-white mb-4">Pintasan Keyboard</h2>
        <div className="divide-y divide-white/[0.06]">
          {shortcuts.map((s) => (
            <div key={s.key} className="flex items-center justify-between gap-4 py-2.5 text-sm">
              <span className="text-zinc-300">{s.action}</span>
              <kbd className="rounded-lg border border-white/15 bg-[#09090B] px-2.5 py-1 font-mono-tabular text-xs text-violet-300 shrink-0">
                {s.key}
              </kbd>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-white/[0.08] bg-[var(--bg-surface)] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-semibold text-white">
            Pengelola Katalog &amp; Administrator
          </h2>
          <p className="mt-1 text-xs text-zinc-400">
            Ingin menambah atau memperbarui daftar lagu di repositori GitHub? Baca dokumentasi
            resmi pengelolaan katalog.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('admin')}
          className="rounded-xl border border-violet-500/40 bg-violet-600/15 px-4 py-2.5 text-xs font-semibold text-violet-300 hover:bg-violet-600/25 whitespace-nowrap shrink-0 cursor-pointer"
        >
          Buka Panduan Admin
        </button>
      </section>
    </div>
  );
};
