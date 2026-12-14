import React, {useState} from 'react';
import {Check, ListPlus, Plus, X} from 'lucide-react';
import {useLibrary} from '../context/LibraryContext';
import {Track} from '../types/music';
import {ArtworkImage} from './ArtworkImage';

interface AddToPlaylistModalProps {
  track: Track | null;
  onClose: () => void;
}

export const AddToPlaylistModal: React.FC<AddToPlaylistModalProps> = ({track, onClose}) => {
  const {playlists, createUserPlaylist, addSongToPlaylist} = useLibrary();
  const [newName, setNewName] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!track) return null;

  const handleCreateAndAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || submitting) return;
    setSubmitting(true);
    try {
      await createUserPlaylist(newName.trim(), [track.id]);
      setNewName('');
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddExisting = async (playlistId: string) => {
    await addSongToPlaylist(playlistId, track.id);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-playlist-heading"
    >
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#111116] p-6 text-zinc-100 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <ArtworkImage
              src={track.cover}
              alt={track.title}
              className="h-12 w-12 rounded-lg shrink-0"
              iconSize={20}
            />
            <div className="min-w-0">
              <h3 id="add-playlist-heading" className="font-display text-base font-semibold truncate">
                Simpan ke Playlist
              </h3>
              <p className="text-xs text-zinc-400 truncate">
                {track.title} · {track.artist}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-zinc-400 hover:bg-white/5 hover:text-white transition-colors cursor-pointer"
            aria-label="Tutup"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={(e) => void handleCreateAndAdd(e)} className="mt-5 flex gap-2">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Nama playlist baru..."
            maxLength={60}
            className="flex-1 rounded-xl border border-white/10 bg-[#09090B] px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-violet-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={!newName.trim() || submitting}
            className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-violet-500 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus size={16} />
            <span>Buat</span>
          </button>
        </form>

        <div className="mt-5 border-t border-white/[0.08] pt-4">
          <p className="text-xs font-medium text-zinc-400 mb-2.5">
            Pilih playlist pribadi Anda ({playlists.length})
          </p>
          {playlists.length === 0 ? (
            <p className="py-6 text-center text-sm text-zinc-500">
              Belum ada playlist lokal. Buat playlist pertama Anda di atas.
            </p>
          ) : (
            <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1">
              {playlists.map((pl) => {
                const alreadyIn = pl.trackIds.includes(track.id);
                return (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => void handleAddExisting(pl.id)}
                    className="w-full flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-2.5 text-left hover:bg-white/[0.06] transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <ListPlus size={16} className="shrink-0 text-violet-400" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-zinc-100 truncate">{pl.name}</p>
                        <p className="text-xs text-zinc-400 font-mono-tabular">
                          {pl.trackIds.length} lagu
                        </p>
                      </div>
                    </div>
                    {alreadyIn && (
                      <span className="inline-flex items-center gap-1 text-xs text-violet-400 shrink-0">
                        <Check size={14} />
                        <span>Ada</span>
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
