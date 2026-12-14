import React from 'react';
import {ArrowDown, ArrowUp, Play, Trash2, X} from 'lucide-react';
import {usePlayer} from '../context/PlayerContext';
import {formatDuration} from '../utils/catalog';
import {ArtworkImage} from './ArtworkImage';

export const QueueDrawer: React.FC = () => {
  const {
    queue,
    currentIndex,
    isQueueOpen,
    setIsQueueOpen,
    playQueueAt,
    removeFromQueue,
    moveQueueItem,
    clearQueue,
  } = usePlayer();

  if (!isQueueOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="queue-drawer-title"
    >
      <div className="flex h-full w-full max-w-md flex-col border-l border-white/10 bg-[#0D0D12] text-zinc-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-4">
          <div>
            <h2 id="queue-drawer-title" className="font-display text-base font-semibold">
              Antrean Pemutaran
            </h2>
            <p className="text-xs text-zinc-400 font-mono-tabular">{queue.length} lagu dalam antrean</p>
          </div>
          <div className="flex items-center gap-2">
            {queue.length > 1 && (
              <button
                type="button"
                onClick={clearQueue}
                className="rounded-lg border border-white/10 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:bg-white/[0.06] transition-colors cursor-pointer"
              >
                Bersihkan
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsQueueOpen(false)}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-zinc-400 hover:bg-white/5 hover:text-white transition-colors cursor-pointer"
              aria-label="Tutup antrean"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-1">
          {queue.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center px-6 text-center">
              <p className="text-sm font-medium text-zinc-300">Antrean masih kosong</p>
              <p className="mt-1 text-xs text-zinc-500">
                Putar lagu mana saja atau klik ikon antrean pada daftar lagu untuk menyusun urutan
                putar.
              </p>
            </div>
          ) : (
            queue.map((track, idx) => {
              const isCurrent = idx === currentIndex;
              return (
                <div
                  key={`${track.id}-${idx}`}
                  className={`flex items-center gap-3 rounded-xl px-3 py-2.5 border ${
                    isCurrent
                      ? 'border-violet-500/40 bg-violet-950/25'
                      : 'border-transparent hover:bg-white/[0.04]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => playQueueAt(idx)}
                    className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg cursor-pointer"
                    aria-label={`Putar ${track.title}`}
                  >
                    <ArtworkImage src={track.cover} alt={track.title} className="h-full w-full" iconSize={16} />
                    {!isCurrent && (
                      <div className="absolute inset-0 flex items-center justify-center bg-black/45 opacity-0 hover:opacity-100 transition-opacity">
                        <Play size={14} fill="currentColor" className="text-white" />
                      </div>
                    )}
                  </button>

                  <div className="min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => playQueueAt(idx)}
                      className={`block w-full truncate text-left text-sm font-medium cursor-pointer ${
                        isCurrent ? 'text-violet-300' : 'text-zinc-100'
                      }`}
                    >
                      {track.title}
                    </button>
                    <p className="text-xs text-zinc-400 truncate">
                      {track.artist} ·{' '}
                      <span className="font-mono-tabular">{formatDuration(track.duration)}</span>
                    </p>
                  </div>

                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveQueueItem(idx, idx - 1)}
                      className="p-1.5 text-zinc-500 hover:text-zinc-200 disabled:opacity-25 cursor-pointer"
                      aria-label="Geser ke atas"
                      title="Geser ke atas"
                    >
                      <ArrowUp size={14} />
                    </button>
                    <button
                      type="button"
                      disabled={idx === queue.length - 1}
                      onClick={() => moveQueueItem(idx, idx + 1)}
                      className="p-1.5 text-zinc-500 hover:text-zinc-200 disabled:opacity-25 cursor-pointer"
                      aria-label="Geser ke bawah"
                      title="Geser ke bawah"
                    >
                      <ArrowDown size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeFromQueue(idx)}
                      className="p-1.5 text-zinc-500 hover:text-rose-400 cursor-pointer"
                      aria-label="Hapus dari antrean"
                      title="Hapus dari antrean"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
