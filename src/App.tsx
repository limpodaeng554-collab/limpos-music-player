import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  Compass,
  Disc3,
  FolderGit2,
  Heart,
  Home,
  Info,
  ListMusic,
  Menu,
  Music,
  Play,
  RefreshCw,
  Search,
  Settings,
  Share2,
  Tag,
  Users,
  X,
} from 'lucide-react';
import {AddToPlaylistModal} from './components/AddToPlaylistModal';
import {ArtworkImage} from './components/ArtworkImage';
import {BrandLogo} from './components/BrandLogo';
import {OfflineIndicator} from './components/OfflineIndicator';
import {PlayerBar} from './components/PlayerBar';
import {PWAInstallButton} from './components/PWAInstallButton';
import {PWAUpdateButton} from './components/PWAUpdateButton';
import {QueueDrawer} from './components/QueueDrawer';
import {ShareAppModal} from './components/ShareAppModal';
import {ShareTrackModal} from './components/ShareTrackModal';
import {AdminAuthProvider, useAdminAuth} from './context/AdminAuthContext';
import {LibraryProvider, useLibrary} from './context/LibraryContext';
import {PlayerProvider, usePlayer} from './context/PlayerContext';
import {
  applyAppUpdate,
  syncAudioPlaybackState,
  usePWAUpdate,
} from './utils/pwaUpdater';
import {fetchFirestoreTrackById} from './utils/firebaseCatalog';
import {shareAppNatively} from './utils/shareApp';
import {
  clearSharedTrackQueryParam,
  getSharedTrackIdFromUrl,
  updateDocumentTrackMeta,
} from './utils/shareTrack';
import {AdminGuidePage} from './pages/AdminGuidePage';
import {AlbumPage} from './pages/AlbumPage';
import {ArtisPage} from './pages/ArtisPage';
import {BerandaPage} from './pages/BerandaPage';
import {FavoritPage} from './pages/FavoritPage';
import {GenrePage} from './pages/GenrePage';
import {JelajahiPage} from './pages/JelajahiPage';
import {PengaturanPage} from './pages/PengaturanPage';
import {PlaylistPage} from './pages/PlaylistPage';
import {SemuaLaguPage} from './pages/SemuaLaguPage';
import {TentangPage} from './pages/TentangPage';
import {NavigationState, PageId, Track} from './types/music';

interface NavItem {
  id: PageId;
  label: string;
  icon: React.ReactNode;
}

const PRIMARY_NAV: NavItem[] = [
  {id: 'beranda', label: 'Beranda', icon: <Home size={18} />},
  {id: 'jelajahi', label: 'Jelajahi Musik', icon: <Compass size={18} />},
  {id: 'semua-lagu', label: 'Semua Lagu', icon: <Music size={18} />},
  {id: 'album', label: 'Album', icon: <Disc3 size={18} />},
  {id: 'artis', label: 'Artis', icon: <Users size={18} />},
  {id: 'genre', label: 'Genre', icon: <Tag size={18} />},
];

const LIBRARY_NAV: NavItem[] = [
  {id: 'playlist', label: 'Playlist', icon: <ListMusic size={18} />},
  {id: 'favorit', label: 'Favorit', icon: <Heart size={18} />},
];

const SYSTEM_NAV: NavItem[] = [
  {id: 'admin', label: 'Login Admin', icon: <FolderGit2 size={18} />},
  {id: 'tentang', label: 'Tentang Aplikasi', icon: <Info size={18} />},
  {id: 'pengaturan', label: 'Pengaturan', icon: <Settings size={18} />},
];

const AppShell: React.FC<{
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  nav: NavigationState;
  setNav: React.Dispatch<React.SetStateAction<NavigationState>>;
  searchQuery: string;
  setSearchQuery: React.Dispatch<React.SetStateAction<string>>;
}> = ({searchInputRef, nav, setNav, searchQuery, setSearchQuery}) => {
  const {
    catalogLoading,
    catalogError,
    tracks,
    trackMap,
    siteBranding,
    reloadCatalog,
    toast,
    showToast,
    shareTargetTrack,
    openShareTrack,
    closeShareTrack,
  } = useLibrary();
  const {cueTrack, playTrack, isPlaying} = usePlayer();
  const {session: adminSession, isFirebaseAdmin, firebaseUser} = useAdminAuth();
  const pwaUpdate = usePWAUpdate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [playlistModalTrack, setPlaylistModalTrack] = useState<Track | null>(null);
  const [incomingSharedTrack, setIncomingSharedTrack] = useState<Track | null>(null);
  const [shareAppOpen, setShareAppOpen] = useState(false);
  const handledShareParamRef = useRef(false);

  const handleShareApp = useCallback(async () => {
    const status = await shareAppNatively();
    if (status === 'shared') {
      showToast('Tautan aplikasi berhasil dibagikan.');
    } else if (status === 'unsupported') {
      setShareAppOpen(true);
    }
  }, [showToast]);

  useEffect(() => {
    syncAudioPlaybackState(isPlaying);
  }, [isPlaying]);

  useEffect(() => {
    if (catalogLoading || handledShareParamRef.current) return;
    const sharedId = getSharedTrackIdFromUrl();
    if (!sharedId) {
      handledShareParamRef.current = true;
      return;
    }

    handledShareParamRef.current = true;
    let cancelled = false;

    const resolveSharedTrack = async () => {
      const fromCatalog = trackMap.get(sharedId);
      const found = fromCatalog || (await fetchFirestoreTrackById(sharedId));
      if (cancelled) return;

      if (found) {
        const queueTracks = fromCatalog
          ? tracks
          : [found, ...tracks.filter((t) => t.id !== found.id)];
        cueTrack(found, queueTracks);
        setIncomingSharedTrack(found);
        updateDocumentTrackMeta(found, siteBranding.siteName);
        showToast(`Lagu yang dibagikan siap diputar: ${found.title}`);
      } else {
        showToast('Lagu dari tautan bagikan tidak ditemukan di katalog.');
      }
      clearSharedTrackQueryParam();
    };

    void resolveSharedTrack();

    return () => {
      cancelled = true;
    };
  }, [catalogLoading, tracks, trackMap, siteBranding.siteName, cueTrack, showToast]);

  useEffect(() => {
    if (shareTargetTrack) {
      updateDocumentTrackMeta(shareTargetTrack, siteBranding.siteName);
    }
  }, [shareTargetTrack, siteBranding.siteName]);

  const navigateTo = useCallback(
    (page: PageId) => {
      setNav({page});
      setMobileMenuOpen(false);
      window.scrollTo({top: 0, behavior: 'smooth'});
    },
    [setNav],
  );

  const handleSelectAlbum = useCallback(
    (album?: string) => {
      setNav({page: 'album', selectedAlbum: album});
      setMobileMenuOpen(false);
      window.scrollTo({top: 0, behavior: 'smooth'});
    },
    [setNav],
  );

  const handleSelectArtist = useCallback(
    (artist?: string) => {
      setNav({page: 'artis', selectedArtist: artist});
      setMobileMenuOpen(false);
      window.scrollTo({top: 0, behavior: 'smooth'});
    },
    [setNav],
  );

  const handleSelectGenre = useCallback(
    (genre?: string) => {
      setNav({page: 'genre', selectedGenre: genre});
      setMobileMenuOpen(false);
      window.scrollTo({top: 0, behavior: 'smooth'});
    },
    [setNav],
  );

  const handleSelectPlaylist = useCallback(
    (playlistId?: string) => {
      setNav({page: 'playlist', selectedPlaylistId: playlistId});
      setMobileMenuOpen(false);
      window.scrollTo({top: 0, behavior: 'smooth'});
    },
    [setNav],
  );

  const handleSearchInput = (val: string) => {
    setSearchQuery(val);
    if (nav.page !== 'jelajahi') {
      setNav({page: 'jelajahi'});
    }
  };

  const renderNavSection = (title: string, items: NavItem[]) => (
    <div className="space-y-0.5">
      <p className="px-3 pb-1 text-[11px] font-medium text-zinc-500">{title}</p>
      {items.map((item) => {
        const active = nav.page === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => navigateTo(item.id)}
            className={`w-full flex items-center gap-3 rounded-lg px-3 py-2 text-[13.5px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
              active
                ? 'bg-white/[0.08] text-white'
                : 'text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200'
            }`}
          >
            <span className={active ? 'text-violet-400' : 'text-zinc-500'}>{item.icon}</span>
            <span className="truncate">{item.label}</span>
          </button>
        );
      })}
    </div>
  );

  const renderPage = () => {
    if (catalogLoading) {
      return (
        <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Memuat katalog">
          <div className="h-64 rounded-2xl bg-white/[0.04] border border-white/[0.06]" />
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-20 rounded-xl bg-white/[0.04]" />
            ))}
          </div>
          <div className="space-y-2">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="h-14 rounded-xl bg-white/[0.04]" />
            ))}
          </div>
        </div>
      );
    }

    if (catalogError && nav.page !== 'pengaturan' && nav.page !== 'tentang' && nav.page !== 'admin') {
      return (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-950/20 p-8 text-center max-w-lg mx-auto my-12">
          <h2 className="font-display text-lg font-semibold text-white">
            Katalog Musik Tidak Dapat Dimuat
          </h2>
          <p className="mt-2 text-sm text-zinc-300">{catalogError}</p>
          <button
            type="button"
            onClick={() => void reloadCatalog()}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-violet-500 cursor-pointer"
          >
            <RefreshCw size={14} />
            <span>Coba Muat Ulang</span>
          </button>
        </div>
      );
    }

    switch (nav.page) {
      case 'beranda':
        return (
          <BerandaPage
            onNavigate={navigateTo}
            onSelectAlbum={handleSelectAlbum}
            onSelectArtist={handleSelectArtist}
            onAddToPlaylist={setPlaylistModalTrack}
          />
        );
      case 'jelajahi':
        return (
          <JelajahiPage
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            onSelectArtist={handleSelectArtist}
            onSelectAlbum={handleSelectAlbum}
            onSelectGenre={handleSelectGenre}
            onAddToPlaylist={setPlaylistModalTrack}
          />
        );
      case 'semua-lagu':
        return (
          <SemuaLaguPage
            onSelectArtist={handleSelectArtist}
            onSelectAlbum={handleSelectAlbum}
            onAddToPlaylist={setPlaylistModalTrack}
          />
        );
      case 'album':
        return (
          <AlbumPage
            selectedAlbum={nav.selectedAlbum}
            onSelectAlbum={handleSelectAlbum}
            onSelectArtist={handleSelectArtist}
            onAddToPlaylist={setPlaylistModalTrack}
          />
        );
      case 'artis':
        return (
          <ArtisPage
            selectedArtist={nav.selectedArtist}
            onSelectArtist={handleSelectArtist}
            onSelectAlbum={handleSelectAlbum}
            onAddToPlaylist={setPlaylistModalTrack}
          />
        );
      case 'genre':
        return (
          <GenrePage
            selectedGenre={nav.selectedGenre}
            onSelectGenre={handleSelectGenre}
            onSelectArtist={handleSelectArtist}
            onSelectAlbum={handleSelectAlbum}
            onAddToPlaylist={setPlaylistModalTrack}
          />
        );
      case 'playlist':
        return (
          <PlaylistPage
            selectedPlaylistId={nav.selectedPlaylistId}
            onSelectPlaylist={handleSelectPlaylist}
            onSelectArtist={handleSelectArtist}
            onSelectAlbum={handleSelectAlbum}
            onAddToPlaylist={setPlaylistModalTrack}
          />
        );
      case 'favorit':
        return (
          <FavoritPage
            onSelectArtist={handleSelectArtist}
            onSelectAlbum={handleSelectAlbum}
            onAddToPlaylist={setPlaylistModalTrack}
          />
        );
      case 'admin':
        return <AdminGuidePage initialTab={nav.adminTab} />;
      case 'tentang':
        return <TentangPage onNavigate={navigateTo} />;
      case 'pengaturan':
        return (
          <PengaturanPage
            onOpenBrandingSettings={() => {
              setNav({page: 'admin', adminTab: 'branding'});
              setMobileMenuOpen(false);
              window.scrollTo({top: 0, behavior: 'smooth'});
            }}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-[232px] shrink-0 flex-col border-r border-[var(--border-hairline)] bg-[var(--bg-canvas)] sticky top-0 h-screen pb-24">
        <div className="px-5 h-16 flex items-center border-b border-[var(--border-hairline)]">
          <button
            type="button"
            onClick={() => navigateTo('beranda')}
            className="text-left focus-visible:outline-none cursor-pointer"
          >
            <BrandLogo />
          </button>
        </div>

        <nav
          aria-label="Navigasi Utama"
          className="flex-1 overflow-y-auto px-3 py-5 space-y-6"
        >
          {renderNavSection('Katalog Bersama', PRIMARY_NAV)}
          {renderNavSection('Koleksi Pribadi', LIBRARY_NAV)}
          {renderNavSection('Aplikasi & Admin', SYSTEM_NAV)}
        </nav>
      </aside>

      {/* Mobile Full Navigation Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden bg-black/70 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Menu Navigasi"
        >
          <div className="flex h-full w-72 flex-col border-r border-white/[0.08] bg-[var(--bg-canvas)] p-4">
            <div className="flex items-center justify-between pb-4 border-b border-white/[0.06]">
              <BrandLogo compact />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-white cursor-pointer"
                aria-label="Tutup menu"
              >
                <X size={20} />
              </button>
            </div>
            <nav className="mt-4 flex-1 overflow-y-auto space-y-5">
              {renderNavSection('Katalog Bersama', PRIMARY_NAV)}
              {renderNavSection('Koleksi Pribadi', LIBRARY_NAV)}
              {renderNavSection('Aplikasi & Admin', SYSTEM_NAV)}
            </nav>
          </div>
          <button
            type="button"
            className="flex-1"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Tutup overlay"
          />
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        <OfflineIndicator />

        {/* Sticky Top Header */}
        <header className="sticky top-0 z-20 flex items-center justify-between gap-4 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/90 backdrop-blur-md px-4 sm:px-6 lg:px-8 h-14 lg:h-16">
          <div className="flex items-center gap-2 lg:hidden min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-zinc-300 hover:bg-white/5 cursor-pointer shrink-0"
              aria-label="Buka menu navigasi"
            >
              <Menu size={20} />
            </button>
            <button
              type="button"
              onClick={() => navigateTo('beranda')}
              className="min-w-0 truncate cursor-pointer"
            >
              <BrandLogo compact />
            </button>
            <button
              type="button"
              onClick={() => void handleShareApp()}
              className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/[0.1] bg-white/[0.03] px-2 text-xs font-medium text-zinc-200 hover:bg-white/[0.08] hover:text-white transition-colors shrink-0 cursor-pointer"
              aria-label="Bagikan Aplikasi"
              title="Bagikan Aplikasi"
            >
              <Share2 size={14} />
              <span className="hidden sm:inline whitespace-nowrap">Bagikan</span>
            </button>
          </div>

          <div className="hidden lg:flex items-center gap-3 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => void handleShareApp()}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/[0.1] bg-white/[0.03] px-3 py-1.5 min-h-[36px] text-xs font-medium text-zinc-200 hover:bg-white/[0.08] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              aria-label="Bagikan Aplikasi"
              title="Bagikan Aplikasi"
            >
              <Share2 size={14} className="text-violet-400" />
              <span>Bagikan Aplikasi</span>
            </button>
            <div className="relative w-full max-w-sm min-w-0">
              <Search
                size={15}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500"
              />
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onChange={(e) => handleSearchInput(e.target.value)}
                placeholder="Cari lagu, artis, album... (/)"
                aria-label="Pencarian musik"
                className="w-full rounded-lg border border-white/[0.08] bg-white/[0.03] py-2 pl-9 pr-4 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-violet-500/60 focus:bg-white/[0.05] focus:outline-none transition-colors"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {(isFirebaseAdmin || adminSession) && (
              <button
                type="button"
                onClick={() => navigateTo('admin')}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-violet-300 hover:bg-white/[0.05] whitespace-nowrap shrink-0 cursor-pointer max-w-[200px] truncate"
              >
                <span className="truncate">
                  Admin: {isFirebaseAdmin ? firebaseUser?.email : `@${adminSession?.userLogin}`}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => navigateTo('jelajahi')}
              className="lg:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-zinc-300 hover:bg-white/5 cursor-pointer"
              aria-label="Cari musik"
            >
              <Search size={18} />
            </button>
            <PWAUpdateButton variant="header" />
            <PWAInstallButton variant="header" />
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 px-4 sm:px-6 lg:px-10 py-6 lg:py-8 pb-36 lg:pb-28 max-w-6xl w-full mx-auto">
          {(pwaUpdate.needRefresh || pwaUpdate.pendingReload) && (
            <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-emerald-500/35 bg-emerald-950/25 px-4 py-3.5">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-emerald-200">
                  Pembaruan Aplikasi Tersedia
                </p>
                <p className="text-xs text-zinc-300 mt-0.5">
                  {pwaUpdate.statusMessage ||
                    'Versi terbaru aplikasi sudah siap diterapkan untuk semua perangkat terpasang.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void applyAppUpdate()}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 whitespace-nowrap shrink-0 self-start sm:self-center cursor-pointer"
              >
                <RefreshCw size={14} />
                <span>Perbarui Sekarang</span>
              </button>
            </div>
          )}
          {incomingSharedTrack && (
            <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-violet-500/35 bg-violet-950/20 p-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <ArtworkImage
                  src={incomingSharedTrack.cover}
                  alt={incomingSharedTrack.title}
                  className="h-14 w-14 rounded-xl border border-white/10 shrink-0"
                  iconSize={22}
                />
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-violet-300">Lagu yang Dibagikan</p>
                  <h2 className="font-display text-base font-semibold text-white truncate">
                    {incomingSharedTrack.title}
                  </h2>
                  <p className="text-xs text-zinc-400 truncate">
                    {incomingSharedTrack.artist} · {incomingSharedTrack.album}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                <button
                  type="button"
                  onClick={() => {
                    playTrack(incomingSharedTrack, tracks);
                    setIncomingSharedTrack(null);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 px-4 py-2 text-xs font-semibold text-white hover:opacity-95 whitespace-nowrap cursor-pointer"
                >
                  <Play size={14} fill="currentColor" />
                  <span>Putar Sekarang</span>
                </button>
                <button
                  type="button"
                  onClick={() => openShareTrack(incomingSharedTrack)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-zinc-200 hover:bg-white/[0.08] whitespace-nowrap cursor-pointer"
                >
                  <Share2 size={14} />
                  <span>Bagikan</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIncomingSharedTrack(null)}
                  className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-white cursor-pointer"
                  aria-label="Tutup banner lagu dibagikan"
                >
                  <X size={16} />
                </button>
              </div>
            </div>
          )}
          {renderPage()}
        </main>
      </div>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Navigasi Bawah"
        className="fixed bottom-0 left-0 right-0 z-30 grid grid-cols-4 h-[56px] border-t border-white/[0.08] bg-[#0B0B10]/95 backdrop-blur-xl lg:hidden"
      >
        {(
          [
            {id: 'beranda', label: 'Beranda', icon: Home},
            {id: 'jelajahi', label: 'Jelajahi', icon: Compass},
            {id: 'playlist', label: 'Playlist', icon: ListMusic},
            {id: 'favorit', label: 'Favorit', icon: Heart},
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = nav.page === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => navigateTo(tab.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors cursor-pointer ${
                active ? 'text-violet-400' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Icon size={19} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Persistent Audio Player Bar & Queue Drawer */}
      <PlayerBar
        onNavigateArtist={handleSelectArtist}
        onNavigateAlbum={handleSelectAlbum}
      />
      <QueueDrawer />

      {/* Add to Playlist Modal */}
      <AddToPlaylistModal
        track={playlistModalTrack}
        onClose={() => setPlaylistModalTrack(null)}
      />

      {/* Share Track Modal */}
      <ShareTrackModal track={shareTargetTrack} onClose={closeShareTrack} />

      {/* Share App Modal */}
      <ShareAppModal open={shareAppOpen} onClose={() => setShareAppOpen(false)} />

      {/* Non-intrusive Action Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-20 right-4 sm:right-6 z-50 rounded-xl border border-violet-500/35 bg-[#141220]/95 backdrop-blur-md px-4 py-2.5 text-xs font-medium text-zinc-100 shadow-2xl"
        >
          {toast}
        </div>
      )}
    </div>
  );
};

class AppErrorBoundary extends React.Component<
  {children: React.ReactNode},
  {hasError: boolean; message: string}
> {
  constructor(props: {children: React.ReactNode}) {
    super(props);
    this.state = {hasError: false, message: ''};
  }

  static getDerivedStateFromError(error: Error) {
    return {hasError: true, message: error.message};
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#09090B] text-zinc-100 flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl border border-rose-500/35 bg-[#121218] p-6 space-y-4">
            <h1 className="font-display text-lg font-semibold text-white">
              Terjadi Gangguan Saat Memuat Aplikasi
            </h1>
            <p className="text-xs text-zinc-400 leading-relaxed">
              Silakan muat ulang halaman untuk memulihkan pemutar musik dan katalog.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500 cursor-pointer"
            >
              Muat Ulang Halaman
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const [nav, setNav] = useState<NavigationState>({page: 'beranda'});
  const [searchQuery, setSearchQuery] = useState('');

  const handleFocusSearch = useCallback(() => {
    setNav({page: 'jelajahi'});
    window.setTimeout(() => {
      searchInputRef.current?.focus();
    }, 50);
  }, []);

  return (
    <AppErrorBoundary>
      <AdminAuthProvider>
        <LibraryProvider>
          <PlayerProvider onFocusSearch={handleFocusSearch}>
            <AppShell
              searchInputRef={searchInputRef}
              nav={nav}
              setNav={setNav}
              searchQuery={searchQuery}
              setSearchQuery={setSearchQuery}
            />
          </PlayerProvider>
        </LibraryProvider>
      </AdminAuthProvider>
    </AppErrorBoundary>
  );
}
