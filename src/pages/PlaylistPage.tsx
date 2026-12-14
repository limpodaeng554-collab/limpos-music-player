import React, {useMemo, useState} from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  Edit3,
  ListMusic,
  Play,
  Plus,
  Shuffle,
  Trash2,
  X,
} from 'lucide-react';
import {useLibrary} from '../context/LibraryContext';
import {usePlayer} from '../context/PlayerContext';
import {Track} from '../types/music';
import {formatDuration} from '../utils/catalog';
import {ArtworkImage} from '../components/ArtworkImage';
import {TrackRow} from '../components/TrackRow';

interface PlaylistPageProps {
  selectedPlaylistId?: string;
  onSelectPlaylist: (id?: string) => void;
  onSelectArtist: (artist: string) => void;
  onSelectAlbum: (album: string) => void;
  onAddToPlaylist: (track: Track) => void;
}

export const PlaylistPage: React.FC<PlaylistPageProps> = ({
  selectedPlaylistId,
  onSelectPlaylist,
  onSelectArtist,
  onSelectAlbum,
  onAddToPlaylist,
}) => {
  const {
    playlists,
    tracks,
    trackMap,
    catalog,
    createUserPlaylist,
    renameUserPlaylist,
    deleteUserPlaylist,
    addSongToPlaylist,
    removeSongFromPlaylist,
    moveSongInPlaylist,
  } = useLibrary();
  const {playTrack} = usePlayer();

  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [showAddSongs, setShowAddSongs] = useState(false);

  const activePlaylist = useMemo(
    () => playlists.find((p) => p.id === selectedPlaylistId),
    [playlists, selectedPlaylistId],
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const created = await createUserPlaylist(newName.trim());
    setNewName('');
    if (created) {
      onSelectPlaylist(created.id);
    }
  };

  const handleSaveRename = async (id: string) => {
    if (!editingName.trim()) return;
    await renameUserPlaylist(id, editingName.trim());
    setEditingId(null);
    setEditingName('');
  };

  if (activePlaylist) {
    const resolvedTracks = activePlaylist.trackIds
      .map((id) => trackMap.get(id))
      .filter((t): t is Track => Boolean(t));
    const totalDur = resolvedTracks.reduce((sum, t) => sum + t.duration, 0);
    const coverSrc = resolvedTracks[0]?.cover;

    return (
      <div className="space-y-6">
        <button
          type="button"
          onClick={() => {
            onSelectPlaylist(undefined);
            setShowAddSongs(false);
          }}
          className="inline-flex items-center gap-2 text-xs font-medium text-zinc-400 hover:text-white transition-colors cursor-pointer"
        >
          <ArrowLeft size={15} />
          <span>Kembali ke Daftar Playlist</span>
        </button>

        <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-6 rounded-2xl border border-white/[0.08] bg-[var(--bg-surface)] p-6">
          <div className="flex items-center gap-5 min-w-0">
            <ArtworkImage
              src={coverSrc}
              alt={activePlaylist.name}
              className="h-28 w-28 sm:h-36 sm:w-36 shrink-0 rounded-xl border border-white/10"
              iconSize={40}
            />
            <div className="min-w-0">
              <p className="text-xs font-medium text-violet-400">Playlist Pribadi (IndexedDB)</p>
              {editingId === activePlaylist.id ? (
                <div className="mt-2 flex items-center gap-2">
                  <input
                    type="text"
                    value={editingName}
                    onChange={(e) => setEditingName(e.target.value)}
                    maxLength={60}
                    autoFocus
                    className="rounded-lg border border-violet-500/50 bg-[#09090B] px-3 py-1.5 text-lg font-semibold text-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => void handleSaveRename(activePlaylist.id)}
                    className="p-2 rounded-lg bg-violet-600 text-white hover:bg-violet-500 cursor-pointer"
                    aria-label="Simpan nama"
                  >
                    <Check size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingId(null)}
                    className="p-2 rounded-lg border border-white/10 text-zinc-400 hover:text-white cursor-pointer"
                    aria-label="Batal ubah nama"
                  >
                    <X size={16} />
                  </button>
                </div>
              ) : (
                <div className="mt-1 flex items-center gap-2.5">
                  <h1 className="font-display text-2xl sm:text-3xl font-bold text-white truncate">
                    {activePlaylist.name}
                  </h1>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(activePlaylist.id);
                      setEditingName(activePlaylist.name);
                    }}
                    className="p-1.5 text-zinc-400 hover:text-white rounded-lg hover:bg-white/5 cursor-pointer"
                    aria-label="Ubah nama playlist"
                    title="Ubah Nama Playlist"
                  >
                    <Edit3 size={15} />
                  </button>
                </div>
              )}

              <p className="mt-2 text-xs text-zinc-400 font-mono-tabular">
                {resolvedTracks.length} lagu · {formatDuration(totalDur)}
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={resolvedTracks.length === 0}
                  onClick={() => playTrack(resolvedTracks[0], resolvedTracks)}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-40 cursor-pointer"
                >
                  <Play size={14} fill="currentColor" />
                  <span>Putar Playlist</span>
                </button>
                <button
                  type="button"
                  disabled={resolvedTracks.length === 0}
                  onClick={() => {
                    const shuffled = [...resolvedTracks].sort(() => Math.random() - 0.5);
                    playTrack(shuffled[0], shuffled);
                  }}
                  className="inline-flex items-center gap-2 rounded-xl border border-white/12 bg-white/[0.04] px-3.5 py-2.5 text-xs font-medium text-zinc-200 hover:bg-white/[0.08] disabled:opacity-40 cursor-pointer"
                >
                  <Shuffle size={14} />
                  <span>Acak</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddSongs((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-violet-500/35 bg-violet-500/10 px-3.5 py-2.5 text-xs font-medium text-violet-300 hover:bg-violet-500/20 cursor-pointer"
                >
                  <Plus size={14} />
                  <span>{showAddSongs ? 'Tutup Pemilih Lagu' : 'Tambah Lagu'}</span>
                </button>
              </div>
            </div>
          </div>

          <div className="shrink-0">
            {confirmDeleteId === activePlaylist.id ? (
              <div className="flex items-center gap-2">
                <span className="text-xs text-rose-300">Hapus playlist ini?</span>
                <button
                  type="button"
                  onClick={() => {
                    void deleteUserPlaylist(activePlaylist.id);
                    setConfirmDeleteId(null);
                    onSelectPlaylist(undefined);
                  }}
                  className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-500 cursor-pointer"
                >
                  Ya, Hapus
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(null)}
                  className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-zinc-300 hover:bg-white/5 cursor-pointer"
                >
                  Batal
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDeleteId(activePlaylist.id)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 px-3.5 py-2 text-xs text-zinc-400 hover:border-rose-500/40 hover:text-rose-300 transition-colors cursor-pointer"
              >
                <Trash2 size={14} />
                <span>Hapus Playlist</span>
              </button>
            )}
          </div>
        </div>

        {/* Add Songs Picker Panel */}
        {showAddSongs && (
          <div className="rounded-2xl border border-violet-500/30 bg-[var(--bg-surface)] p-4">
            <h2 className="font-display text-sm font-semibold text-white mb-3">
              Tambahkan Lagu dari Katalog Bersama
            </h2>
            <div className="max-h-72 overflow-y-auto space-y-1.5 pr-1">
              {tracks.map((track) => (
                <div
                  key={track.id}
                  className="flex items-center justify-between gap-3 rounded-xl px-3 py-2 hover:bg-white/[0.04]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <ArtworkImage
                      src={track.cover}
                      alt={track.title}
                      className="h-9 w-9 shrink-0 rounded-md"
                      iconSize={15}
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-zinc-100">{track.title}</p>
                      <p className="truncate text-xs text-zinc-400">
                        {track.artist} · {track.album}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void addSongToPlaylist(activePlaylist.id, track.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-violet-600 hover:border-violet-500 hover:text-white transition-colors shrink-0 cursor-pointer"
                  >
                    <Plus size={13} />
                    <span>Tambah</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Playlist Tracks */}
        {resolvedTracks.length === 0 ? (
          <div className="rounded-2xl border border-white/[0.08] bg-[var(--bg-surface)] px-6 py-12 text-center">
            <p className="text-sm font-medium text-zinc-200">Playlist ini masih kosong</p>
            <p className="mt-1 text-xs text-zinc-400">
              Klik tombol &ldquo;Tambah Lagu&rdquo; di atas atau gunakan tombol simpan pada daftar
              lagu mana pun.
            </p>
          </div>
        ) : (
          <div className="rounded-2xl border border-white/[0.08] bg-[var(--bg-surface)] p-2 sm:p-3 space-y-0.5">
            {resolvedTracks.map((track, idx) => (
              <TrackRow
                key={`${track.id}-${idx}`}
                track={track}
                index={idx}
                contextList={resolvedTracks}
                onAddToPlaylist={onAddToPlaylist}
                onNavigateArtist={onSelectArtist}
                onNavigateAlbum={onSelectAlbum}
                extraActions={
                  <div className="flex items-center gap-0.5 mr-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => void moveSongInPlaylist(activePlaylist.id, idx, idx - 1)}
                      className="p-1.5 text-zinc-500 hover:text-zinc-200 disabled:opacity-25 cursor-pointer"
                      aria-label="Naikkan urutan"
                      title="Naikkan urutan"
                    >
                      <ArrowUp size={14} />
                    </button>
                    <button
                      type="button"
                      disabled={idx === resolvedTracks.length - 1}
                      onClick={() => void moveSongInPlaylist(activePlaylist.id, idx, idx + 1)}
                      className="p-1.5 text-zinc-500 hover:text-zinc-200 disabled:opacity-25 cursor-pointer"
                      aria-label="Turunkan urutan"
                      title="Turunkan urutan"
                    >
                      <ArrowDown size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => void removeSongFromPlaylist(activePlaylist.id, idx)}
                      className="p-1.5 text-zinc-500 hover:text-rose-400 cursor-pointer"
                      aria-label="Hapus dari playlist"
                      title="Hapus dari playlist"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                }
              />
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">Playlist Pribadi</h1>
        <p className="mt-1 text-sm text-zinc-400">
          Susun daftar putar Anda sendiri. Tersimpan secara lokal di peramban via IndexedDB tanpa
          mengubah katalog pusat.
        </p>
      </div>

      {/* Create Playlist Form */}
      <form
        onSubmit={(e) => void handleCreate(e)}
        className="flex flex-col sm:flex-row gap-3 max-w-xl rounded-2xl border border-white/[0.08] bg-[var(--bg-surface)] p-4"
      >
        <input
          type="text"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="Tulis nama playlist baru (mis. Fokus Pagi)..."
          maxLength={60}
          className="flex-1 rounded-xl border border-white/10 bg-[#09090B] px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-violet-500 focus:outline-none"
        />
        <button
          type="submit"
          disabled={!newName.trim()}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus size={16} />
          <span>Buat Playlist</span>
        </button>
      </form>

      {/* User Playlists */}
      <section>
        <h2 className="font-display text-lg font-semibold text-white mb-4">
          Koleksi Playlist Anda ({playlists.length})
        </h2>

        {playlists.length === 0 ? (
          <div className="rounded-2xl border border-white/[0.08] bg-[var(--bg-surface)] px-6 py-12 text-center">
            <ListMusic size={32} className="mx-auto text-zinc-500 mb-3" />
            <p className="text-sm font-medium text-zinc-200">Belum ada playlist pribadi</p>
            <p className="mt-1 text-xs text-zinc-400">
              Buat playlist baru melalui kolom di atas atau salin rekomendasi kurasi di bawah ini.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {playlists.map((pl) => {
              const firstTrack = pl.trackIds
                .map((id) => trackMap.get(id))
                .find((t): t is Track => Boolean(t));
              return (
                <div
                  key={pl.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[var(--bg-surface)] p-4 hover:border-violet-500/40 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onSelectPlaylist(pl.id)}
                    className="flex min-w-0 flex-1 items-center gap-3.5 text-left cursor-pointer"
                  >
                    <ArtworkImage
                      src={firstTrack?.cover}
                      alt={pl.name}
                      className="h-14 w-14 shrink-0 rounded-xl"
                      iconSize={22}
                    />
                    <div className="min-w-0">
                      <p className="truncate font-display text-base font-semibold text-white">
                        {pl.name}
                      </p>
                      <p className="mt-0.5 text-xs text-zinc-400 font-mono-tabular">
                        {pl.trackIds.length} lagu
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const plTracks = pl.trackIds
                        .map((id) => trackMap.get(id))
                        .filter((t): t is Track => Boolean(t));
                      if (plTracks.length > 0) playTrack(plTracks[0], plTracks);
                    }}
                    disabled={pl.trackIds.length === 0}
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-violet-600/20 text-violet-300 hover:bg-violet-600 hover:text-white disabled:opacity-30 transition-colors cursor-pointer"
                    aria-label={`Putar ${pl.name}`}
                  >
                    <Play size={16} fill="currentColor" className="ml-0.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Recommended Playlists Clone Helper */}
      {catalog && catalog.recommendedPlaylists.length > 0 && (
        <section>
          <h2 className="font-display text-lg font-semibold text-white mb-3">
            Rekomendasi Katalog (Salin ke Playlist Pribadi)
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {catalog.recommendedPlaylists.map((rec) => (
              <div
                key={rec.id}
                className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[var(--bg-surface)] p-4"
              >
                <div className="flex items-center gap-3">
                  <ArtworkImage
                    src={rec.cover}
                    alt={rec.title}
                    className="h-12 w-12 shrink-0 rounded-lg"
                    iconSize={18}
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-white">{rec.title}</p>
                    <p className="text-xs text-zinc-400 font-mono-tabular">
                      {rec.trackIds.length} lagu
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void createUserPlaylist(rec.title, rec.trackIds)}
                  className="mt-4 inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-white/[0.08] cursor-pointer"
                >
                  <Plus size={14} />
                  <span>Simpan sebagai Playlist Saya</span>
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
