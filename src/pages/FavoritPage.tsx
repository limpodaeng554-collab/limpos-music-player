import React, {useMemo, useState} from 'react';
import {Clock, Heart, Play, Trash2} from 'lucide-react';
import {useLibrary} from '../context/LibraryContext';
import {usePlayer} from '../context/PlayerContext';
import {Track} from '../types/music';
import {TrackRow} from '../components/TrackRow';

interface FavoritPageProps {
  onSelectArtist: (artist: string) => void;
  onSelectAlbum: (album: string) => void;
  onAddToPlaylist: (track: Track) => void;
}

export const FavoritPage: React.FC<FavoritPageProps> = ({
  onSelectArtist,
  onSelectAlbum,
  onAddToPlaylist,
}) => {
  const {tracks, trackMap, favoriteIds, history, clearHistoryList} = useLibrary();
  const {playTrack} = usePlayer();
  const [activeTab, setActiveTab] = useState<'favorit' | 'riwayat'>('favorit');

  const favoriteTracks = useMemo(
    () => tracks.filter((t) => favoriteIds.has(t.id)),
    [tracks, favoriteIds],
  );

  const historyRows = useMemo(() => {
    return history
      .map((item) => {
        const track = trackMap.get(item.trackId);
        if (!track) return null;
        return {item, track};
      })
      .filter((x): x is {item: (typeof history)[number]; track: Track} => Boolean(x));
  }, [history, trackMap]);

  const formatTimestamp = (ms: number) => {
    try {
      return new Intl.DateTimeFormat('id-ID', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(ms));
    } catch {
      return '';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Favorit &amp; Riwayat
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Daftar lagu yang Anda sukai dan riwayat pemutaran lokal di perangkat ini.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-white/[0.08] bg-[var(--bg-surface)] p-1 self-start">
          <button
            type="button"
            onClick={() => setActiveTab('favorit')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-medium transition-colors cursor-pointer ${
              activeTab === 'favorit'
                ? 'bg-violet-600 text-white'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Heart size={14} />
            <span>Favorit ({favoriteTracks.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('riwayat')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-medium transition-colors cursor-pointer ${
              activeTab === 'riwayat'
                ? 'bg-violet-600 text-white'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Clock size={14} />
            <span>Riwayat ({historyRows.length})</span>
          </button>
        </div>
      </div>

      {activeTab === 'favorit' ? (
        <section className="space-y-4">
          {favoriteTracks.length > 0 && (
            <div>
              <button
                type="button"
                onClick={() => playTrack(favoriteTracks[0], favoriteTracks)}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:opacity-95 cursor-pointer"
              >
                <Play size={14} fill="currentColor" />
                <span>Putar Semua Favorit</span>
              </button>
            </div>
          )}

          {favoriteTracks.length === 0 ? (
            <div className="rounded-2xl border border-white/[0.08] bg-[var(--bg-surface)] px-6 py-12 text-center">
              <Heart size={32} className="mx-auto text-zinc-500 mb-3" />
              <p className="text-sm font-medium text-zinc-200">Belum ada lagu favorit</p>
              <p className="mt-1 text-xs text-zinc-400">
                Ketuk ikon hati pada lagu mana saja untuk menyimpannya di sini.
              </p>
            </div>
          ) : (
            <div className="rounded-2xl border border-white/[0.08] bg-[var(--bg-surface)] p-2 sm:p-3 space-y-0.5">
              {favoriteTracks.map((track, idx) => (
                <TrackRow
                  key={track.id}
                  track={track}
                  index={idx}
                  contextList={favoriteTracks}
                  onAddToPlaylist={onAddToPlaylist}
                  onNavigateArtist={onSelectArtist}
                  onNavigateAlbum={onSelectAlbum}
                />
              ))}
            </div>
          )}
        </section>
      ) : (
        <section className="space-y-4">
          {historyRows.length > 0 && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => void clearHistoryList()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 px-3.5 py-2 text-xs text-zinc-300 hover:border-rose-500/40 hover:text-rose-300 transition-colors cursor-pointer"
              >
                <Trash2 size={14} />
                <span>Bersihkan Riwayat</span>
              </button>
            </div>
          )}

          {historyRows.length === 0 ? (
            <div className="rounded-2xl border border-white/[0.08] bg-[var(--bg-surface)] px-6 py-12 text-center">
              <Clock size={32} className="mx-auto text-zinc-500 mb-3" />
              <p className="text-sm font-medium text-zinc-200">Riwayat pemutaran kosong</p>
              <p className="mt-1 text-xs text-zinc-400">
                Lagu yang Anda putar akan tercatat secara otomatis di penyimpanan lokal perangkat.
              </p>
            </div>
          ) : (
            <div className="rounded-2xl border border-white/[0.08] bg-[var(--bg-surface)] p-2 sm:p-3 space-y-0.5">
              {historyRows.map(({item, track}, idx) => (
                <TrackRow
                  key={item.id}
                  track={track}
                  index={idx}
                  contextList={historyRows.map((h) => h.track)}
                  onAddToPlaylist={onAddToPlaylist}
                  onNavigateArtist={onSelectArtist}
                  onNavigateAlbum={onSelectAlbum}
                  extraActions={
                    <span className="hidden md:inline font-mono-tabular text-[11px] text-zinc-500 mr-2">
                      {formatTimestamp(item.playedAt)}
                    </span>
                  }
                />
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
