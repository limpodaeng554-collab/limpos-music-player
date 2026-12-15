import React from 'react';
import {ArrowRight, Disc3, Headphones, Play, Shuffle, Users} from 'lucide-react';
import {useLibrary} from '../context/LibraryContext';
import {usePlayer} from '../context/PlayerContext';
import {PageId, Track} from '../types/music';
import {formatDuration, formatPlayCount} from '../utils/catalog';
import {ArtworkImage} from '../components/ArtworkImage';
import {TrackRow} from '../components/TrackRow';

interface BerandaPageProps {
  onNavigate: (page: PageId) => void;
  onSelectAlbum: (album: string) => void;
  onSelectArtist: (artist: string) => void;
  onAddToPlaylist: (track: Track) => void;
}

export const BerandaPage: React.FC<BerandaPageProps> = ({
  onNavigate,
  onSelectAlbum,
  onSelectArtist,
  onAddToPlaylist,
}) => {
  const {catalog, tracks, firestoreTrackIds, trackMap, siteBranding} = useLibrary();
  const {playTrack} = usePlayer();

  const featuredTracks = tracks.filter((t) => t.featured);
  const latestTracks = tracks.slice(0, 6);

  // Aggregate unique albums
  const albums = React.useMemo(() => {
    const map = new Map<string, {name: string; artist: string; cover: string; count: number}>();
    tracks.forEach((t) => {
      const existing = map.get(t.album);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(t.album, {
          name: t.album,
          artist: t.artist,
          cover: t.cover,
          count: 1,
        });
      }
    });
    return Array.from(map.values());
  }, [tracks]);

  // Aggregate unique artists
  const artists = React.useMemo(() => {
    const map = new Map<string, {name: string; cover: string; count: number; genre: string}>();
    tracks.forEach((t) => {
      const existing = map.get(t.artist);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(t.artist, {
          name: t.artist,
          cover: t.cover,
          count: 1,
          genre: t.genre,
        });
      }
    });
    return Array.from(map.values());
  }, [tracks]);

  const genresCount = React.useMemo(() => new Set(tracks.map((t) => t.genre)).size, [tracks]);

  const handlePlayAllFeatured = () => {
    const list = featuredTracks.length > 0 ? featuredTracks : tracks;
    if (list.length > 0) {
      playTrack(list[0], list);
    }
  };

  const handlePlayRandom = () => {
    if (tracks.length === 0) return;
    const shuffled = [...tracks].sort(() => Math.random() - 0.5);
    playTrack(shuffled[0], shuffled);
  };

  return (
    <div className="space-y-12">
      {/* Clean Editorial Hero */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
        <div className="lg:col-span-7 flex flex-col justify-center">
          <p className="text-xs font-medium text-violet-400 tracking-wide">
            {siteBranding.heroKicker}
          </p>
          <h1 className="mt-2.5 font-display text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight leading-[1.12] text-white [text-wrap:balance]">
            {siteBranding.heroTitle}
          </h1>
          <p className="mt-4 max-w-xl text-sm sm:text-[15px] leading-relaxed text-zinc-400">
            {siteBranding.heroSubtitle}
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handlePlayAllFeatured}
              disabled={tracks.length === 0}
              className="inline-flex items-center gap-2 rounded-lg bg-violet-600 hover:bg-violet-500 px-5 py-2.5 min-h-[42px] text-sm font-medium text-white disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play size={15} fill="currentColor" />
              <span>
                {featuredTracks.length > 0 ? 'Putar Koleksi Unggulan' : 'Putar Semua Lagu'}
              </span>
            </button>
            <button
              type="button"
              onClick={handlePlayRandom}
              disabled={tracks.length === 0}
              className="inline-flex items-center gap-2 rounded-lg border border-white/[0.1] bg-white/[0.03] px-4 py-2.5 min-h-[42px] text-sm font-medium text-zinc-200 hover:bg-white/[0.07] disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Shuffle size={15} />
              <span>Putar Acak</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('jelajahi')}
              className="inline-flex items-center gap-1.5 px-2.5 py-2.5 min-h-[42px] text-sm font-medium text-zinc-400 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Jelajahi Musik</span>
              <ArrowRight size={15} />
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 relative overflow-hidden rounded-2xl border border-white/[0.08] aspect-[16/10] lg:aspect-[5/4]">
          <ArtworkImage
            src={siteBranding.bannerUrl || catalog?.heroCover || 'covers/hero-studio.jpg'}
            alt={siteBranding.siteName}
            className="h-full w-full object-cover"
            iconSize={48}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
          <div className="absolute bottom-0 left-0 right-0 p-5 sm:p-6">
            <p className="font-display text-base sm:text-lg font-semibold text-white">
              {siteBranding.libraryName || catalog?.libraryName || "LIMPO'S MUSIC LIBRARY"}
            </p>
            <p className="mt-0.5 text-xs text-zinc-300 font-mono-tabular">
              Pembaruan {catalog?.updatedAt || '2026'} · {tracks.length} lagu tersedia
            </p>
          </div>
        </div>
      </section>

      {/* Hairline Catalog Summary Bar */}
      <section className="grid grid-cols-2 lg:grid-cols-4 border-y border-white/[0.07] divide-y sm:divide-y-0 lg:divide-x divide-white/[0.07]">
        <button
          type="button"
          onClick={() => onNavigate('semua-lagu')}
          className="px-2 py-4 lg:px-5 text-left hover:bg-white/[0.02] transition-colors cursor-pointer"
        >
          <p className="text-xs text-zinc-500">Total Lagu</p>
          <p className="mt-1 font-display text-2xl font-semibold text-white font-mono-tabular">
            {tracks.length}
          </p>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('album')}
          className="px-2 py-4 lg:px-5 text-left hover:bg-white/[0.02] transition-colors cursor-pointer"
        >
          <p className="text-xs text-zinc-500">Koleksi Album</p>
          <p className="mt-1 font-display text-2xl font-semibold text-white font-mono-tabular">
            {albums.length}
          </p>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('artis')}
          className="px-2 py-4 lg:px-5 text-left hover:bg-white/[0.02] transition-colors cursor-pointer"
        >
          <p className="text-xs text-zinc-500">Artis &amp; Komposer</p>
          <p className="mt-1 font-display text-2xl font-semibold text-white font-mono-tabular">
            {artists.length}
          </p>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('genre')}
          className="px-2 py-4 lg:px-5 text-left hover:bg-white/[0.02] transition-colors cursor-pointer"
        >
          <p className="text-xs text-zinc-500">Ragam Genre</p>
          <p className="mt-1 font-display text-2xl font-semibold text-white font-mono-tabular">
            {genresCount}
          </p>
        </button>
      </section>

      {/* Musik Unggulan */}
      {siteBranding.showFeaturedSection && featuredTracks.length > 0 && (
        <section>
          <div className="flex items-center justify-between gap-4 mb-4">
            <h2 className="font-display text-lg sm:text-xl font-semibold text-white">
              Musik Unggulan
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('semua-lagu')}
              className="text-xs font-medium text-zinc-400 hover:text-white whitespace-nowrap cursor-pointer transition-colors"
            >
              Lihat Semua
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 sm:gap-5">
            {featuredTracks.slice(0, 5).map((track) => (
              <div key={track.id} className="group">
                <button
                  type="button"
                  onClick={() => playTrack(track, featuredTracks)}
                  className="relative aspect-square w-full overflow-hidden rounded-xl border border-white/[0.07] cursor-pointer"
                  aria-label={`Putar ${track.title}`}
                >
                  <ArtworkImage
                    src={track.cover}
                    alt={track.title}
                    className="h-full w-full transition-transform duration-300 group-hover:scale-[1.03]"
                    iconSize={32}
                  />
                  <div className="absolute inset-0 flex items-center justify-center bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity">
                    <span className="h-11 w-11 flex items-center justify-center rounded-full bg-white text-zinc-950 shadow-lg">
                      <Play size={18} fill="currentColor" className="ml-0.5" />
                    </span>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => playTrack(track, featuredTracks)}
                  className="mt-2.5 block w-full truncate text-left text-sm font-medium text-zinc-100 hover:text-white cursor-pointer"
                >
                  {track.title}
                </button>
                <p className="mt-0.5 truncate text-xs text-zinc-400">
                  {track.artist} ·{' '}
                  <span className="font-mono-tabular">{formatDuration(track.duration)}</span>
                </p>
                {firestoreTrackIds.has(track.id) && (
                  <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-zinc-500 font-mono-tabular">
                    <Headphones size={11} className="text-zinc-500 shrink-0" />
                    <span>{formatPlayCount(track.playCount ?? 0)}</span>
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Lagu Terbaru */}
      <section>
        <div className="flex items-center justify-between gap-4 mb-3">
          <h2 className="font-display text-lg sm:text-xl font-semibold text-white">Lagu Terbaru</h2>
          <button
            type="button"
            onClick={() => onNavigate('semua-lagu')}
            className="text-xs font-medium text-zinc-400 hover:text-white whitespace-nowrap cursor-pointer transition-colors"
          >
            Semua ({tracks.length})
          </button>
        </div>

        {latestTracks.length === 0 ? (
          <div className="border-t border-white/[0.07] py-12 text-center space-y-3">
            <p className="text-sm font-medium text-zinc-200">
              Belum ada lagu di katalog perpustakaan bersama.
            </p>
            <p className="text-xs text-zinc-400">
              Administrator dapat mengunggah lagu melalui menu Login Admin.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-4 py-2 text-xs font-medium text-white hover:bg-violet-500 transition-colors cursor-pointer"
            >
              <span>Buka Login Admin</span>
              <ArrowRight size={13} />
            </button>
          </div>
        ) : (
          <div className="divide-y divide-white/[0.05] border-t border-white/[0.07]">
            {latestTracks.map((track, idx) => (
              <TrackRow
                key={track.id}
                track={track}
                index={idx}
                contextList={latestTracks}
                onAddToPlaylist={onAddToPlaylist}
                onNavigateArtist={onSelectArtist}
                onNavigateAlbum={onSelectAlbum}
              />
            ))}
          </div>
        )}
      </section>

      {/* Album & Artis Highlights */}
      {(albums.length > 0 || artists.length > 0) && (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-10">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-lg sm:text-xl font-semibold text-white">
                Album Pilihan
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('album')}
                className="text-xs font-medium text-zinc-400 hover:text-white cursor-pointer transition-colors"
              >
                Semua Album
              </button>
            </div>
            <div className="divide-y divide-white/[0.05] border-t border-white/[0.07]">
              {albums.slice(0, 4).map((album) => (
                <button
                  key={album.name}
                  type="button"
                  onClick={() => onSelectAlbum(album.name)}
                  className="w-full flex items-center gap-3.5 px-2 py-2.5 text-left hover:bg-white/[0.03] rounded-lg transition-colors cursor-pointer"
                >
                  <ArtworkImage
                    src={album.cover}
                    alt={album.name}
                    className="h-12 w-12 shrink-0 rounded-md"
                    iconSize={18}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-zinc-100">{album.name}</p>
                    <p className="mt-0.5 truncate text-xs text-zinc-400">{album.artist}</p>
                  </div>
                  <span className="text-xs text-zinc-500 font-mono-tabular flex items-center gap-1 shrink-0">
                    <Disc3 size={12} />
                    <span>{album.count} lagu</span>
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-lg sm:text-xl font-semibold text-white">
                Artis di Katalog
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('artis')}
                className="text-xs font-medium text-zinc-400 hover:text-white cursor-pointer transition-colors"
              >
                Semua Artis
              </button>
            </div>
            <div className="divide-y divide-white/[0.05] border-t border-white/[0.07]">
              {artists.slice(0, 4).map((artist) => (
                <button
                  key={artist.name}
                  type="button"
                  onClick={() => onSelectArtist(artist.name)}
                  className="w-full flex items-center gap-3.5 px-2 py-2.5 text-left hover:bg-white/[0.03] rounded-lg transition-colors cursor-pointer"
                >
                  <ArtworkImage
                    src={artist.cover}
                    alt={artist.name}
                    className="h-12 w-12 shrink-0 rounded-full"
                    iconSize={18}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-zinc-100">{artist.name}</p>
                    <p className="mt-0.5 truncate text-xs text-zinc-400">{artist.genre}</p>
                  </div>
                  <span className="text-xs text-zinc-500 font-mono-tabular flex items-center gap-1 shrink-0">
                    <Users size={12} />
                    <span>{artist.count} lagu</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Rekomendasi Playlist */}
      {siteBranding.showRecommendedPlaylists && catalog && catalog.recommendedPlaylists.length > 0 && (
        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-lg sm:text-xl font-semibold text-white">
              Rekomendasi Playlist
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {catalog.recommendedPlaylists.map((rec) => {
              const recTracks = rec.trackIds
                .map((id) => trackMap.get(id))
                .filter((t): t is Track => Boolean(t));
              const totalDur = recTracks.reduce((sum, t) => sum + t.duration, 0);

              return (
                <div
                  key={rec.id}
                  className="flex flex-col justify-between rounded-xl border border-white/[0.07] bg-[var(--bg-surface)] p-4 hover:border-white/[0.14] transition-colors"
                >
                  <div>
                    <div className="flex items-center gap-3.5">
                      <ArtworkImage
                        src={rec.cover}
                        alt={rec.title}
                        className="h-14 w-14 shrink-0 rounded-lg"
                        iconSize={22}
                      />
                      <div className="min-w-0">
                        <h3 className="font-display text-base font-semibold text-white truncate">
                          {rec.title}
                        </h3>
                        <p className="mt-0.5 text-xs text-zinc-400 font-mono-tabular">
                          {recTracks.length} lagu · {formatDuration(totalDur)}
                        </p>
                      </div>
                    </div>
                    <p className="mt-3 text-xs leading-relaxed text-zinc-400">
                      {rec.description}
                    </p>
                  </div>
                  <div className="mt-4 pt-3 border-t border-white/[0.06] flex items-center justify-between">
                    <button
                      type="button"
                      disabled={recTracks.length === 0}
                      onClick={() => recTracks.length > 0 && playTrack(recTracks[0], recTracks)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-violet-500 transition-colors cursor-pointer"
                    >
                      <Play size={13} fill="currentColor" />
                      <span>Putar Playlist</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
