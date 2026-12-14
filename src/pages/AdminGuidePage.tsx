import React, {useState} from 'react';
import {AlertCircle, Check, CheckCircle2, Copy, FolderGit2, RefreshCw} from 'lucide-react';
import {useLibrary} from '../context/LibraryContext';

export const AdminGuidePage: React.FC = () => {
  const {catalog, tracks, catalogWarnings, reloadCatalog} = useLibrary();

  const [id, setId] = useState('limpo-009');
  const [title, setTitle] = useState('Judul Lagu Baru');
  const [artist, setArtist] = useState('Nama Artis');
  const [album, setAlbum] = useState('Nama Album');
  const [genre, setGenre] = useState('Synthwave');
  const [duration, setDuration] = useState('185');
  const [coverFile, setCoverFile] = useState('senja-elektrik.jpg');
  const [audioFile, setAudioFile] = useState('lagu-baru.mp3');
  const [copied, setCopied] = useState(false);

  const generatedSnippet = JSON.stringify(
    {
      id: id.trim() || 'limpo-009',
      title: title.trim() || 'Judul Lagu Baru',
      artist: artist.trim() || 'Nama Artis',
      album: album.trim() || 'Nama Album',
      genre: genre.trim() || 'Lainnya',
      duration: Math.max(1, Number(duration) || 180),
      cover: `covers/${coverFile.trim().replace(/^covers\//, '')}`,
      audioUrl: `music/${audioFile.trim().replace(/^music\//, '')}`,
      year: 2026,
      featured: false,
      license: 'Karya Original · Izin Publikasi Resmi',
    },
    null,
    2,
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(generatedSnippet);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard restriction
    }
  };

  return (
    <div className="space-y-8 max-w-4xl">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
          Dashboard Informasi Administrator
        </h1>
        <p className="mt-1 text-sm text-zinc-400 leading-relaxed">
          Panduan resmi pengelolaan katalog musik pusat <code className="text-violet-300">music.json</code>{' '}
          melalui repositori GitHub agar operasional tetap gratis Rp0 dan aman tanpa kredensial di
          kode frontend.
        </p>
      </div>

      {/* Live Catalog Health */}
      <section className="rounded-2xl border border-white/[0.08] bg-[var(--bg-surface)] p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <CheckCircle2 size={22} className="text-emerald-400 shrink-0" />
            <div>
              <h2 className="font-display text-lg font-semibold text-white">
                Status Validasi Katalog Pusat
              </h2>
              <p className="text-xs text-zinc-400 font-mono-tabular">
                Versi {catalog?.version || '1.0.0'} · {tracks.length} lagu tervalidasi · Pembaruan{' '}
                {catalog?.updatedAt || '-'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void reloadCatalog()}
            className="inline-flex items-center gap-2 rounded-xl border border-white/12 bg-white/[0.04] px-4 py-2 text-xs font-medium text-zinc-200 hover:bg-white/[0.08] cursor-pointer self-start sm:self-auto"
          >
            <RefreshCw size={14} />
            <span>Muat Ulang music.json</span>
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
            Seluruh entri lagu pada <code className="text-zinc-200">public/music.json</code> telah
            memenuhi skema wajib (ID unik, judul, artis, album, genre, durasi, cover, dan lokasi
            audio relatif).
          </p>
        )}
      </section>

      {/* Workflow Steps */}
      <section className="rounded-2xl border border-white/[0.08] bg-[var(--bg-surface)] p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <FolderGit2 size={20} className="text-violet-400" />
          <h2 className="font-display text-lg font-semibold text-white">
            Alur Menambah Lagu ke Perpustakaan Bersama
          </h2>
        </div>

        <ol className="space-y-3 text-sm text-zinc-300 list-decimal list-inside leading-relaxed">
          <li>
            Pastikan Anda memiliki hak cipta atau izin distribusi publik atas file audio MP3 dan
            gambar sampul album.
          </li>
          <li>
            Simpan file audio MP3 ke folder <code className="text-violet-300">public/music/</code>{' '}
            (disarankan bitrate 128–192 kbps dengan nama huruf kecil tanpa spasi, misalnya{' '}
            <code className="text-zinc-200">lagu-baru.mp3</code>).
          </li>
          <li>
            Simpan gambar sampul rasio 1:1 (JPG/WebP/PNG, maksimal ~500 KB) ke folder{' '}
            <code className="text-violet-300">public/covers/</code>.
          </li>
          <li>
            Tambahkan objek lagu baru ke array <code className="text-violet-300">tracks</code> di
            dalam <code className="text-violet-300">public/music.json</code> menggunakan alamat
            aset relatif (tanpa garis miring di depan) agar kompatibel dengan GitHub Pages.
          </li>
          <li>
            Commit dan push ke cabang <code className="text-zinc-200">main</code> di GitHub.
            GitHub Actions akan membangun ulang dan menerbitkan perubahan secara otomatis dengan
            biaya Rp0.
          </li>
        </ol>

        <div className="rounded-xl border border-white/[0.08] bg-[#09090B] p-4 text-xs text-zinc-400 leading-relaxed">
          <p className="font-semibold text-zinc-200 mb-1">Batas Kapasitas GitHub Free &amp; Pages</p>
          <p>
            Jaga ukuran tiap file di bawah 100 MB (ideal 3–8 MB per MP3), total repositori di bawah
            1 GB, dan pantau batas lalu lintas GitHub Pages (100 GB/bulan). Jika kapasitas
            mendekati batas, hentikan penambahan file baru dan arsipkan rilisan lama.
          </p>
        </div>
      </section>

      {/* JSON Generator Helper */}
      <section className="rounded-2xl border border-white/[0.08] bg-[var(--bg-surface)] p-6 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-white">
              Generator Entri JSON Katalog
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Bantu susun blok JSON valid untuk ditempel ke{' '}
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

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <label className="space-y-1">
            <span className="text-zinc-400">ID Unik</span>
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
            <span className="text-zinc-400">Nama File Cover (di public/covers/)</span>
            <input
              type="text"
              value={coverFile}
              onChange={(e) => setCoverFile(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-[#09090B] px-3 py-2 text-zinc-100 focus:border-violet-500 focus:outline-none"
            />
          </label>
          <label className="space-y-1">
            <span className="text-zinc-400">Nama File MP3 (di public/music/)</span>
            <input
              type="text"
              value={audioFile}
              onChange={(e) => setAudioFile(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-[#09090B] px-3 py-2 text-zinc-100 focus:border-violet-500 focus:outline-none"
            />
          </label>
        </div>

        <pre className="overflow-x-auto rounded-xl border border-white/[0.08] bg-[#09090B] p-4 font-mono-tabular text-xs text-violet-200">
          {generatedSnippet}
        </pre>
      </section>
    </div>
  );
};
