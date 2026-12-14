export interface Track {
  id: string;
  title: string;
  artist: string;
  album: string;
  genre: string;
  duration: number;
  cover: string;
  audioUrl: string;
  audioPublicId?: string;
  coverPublicId?: string;
  year?: number;
  featured?: boolean;
  license?: string;
}

export interface RecommendedPlaylist {
  id: string;
  title: string;
  description: string;
  cover: string;
  trackIds: string[];
}

export interface MusicCatalog {
  libraryName: string;
  version: string;
  updatedAt: string;
  heroCover: string;
  tracks: Track[];
  recommendedPlaylists: RecommendedPlaylist[];
}

export interface UserPlaylist {
  id: string;
  name: string;
  trackIds: string[];
  createdAt: number;
  updatedAt: number;
}

export interface FavoriteRecord {
  trackId: string;
  addedAt: number;
}

export interface PlayHistoryItem {
  id: string;
  trackId: string;
  playedAt: number;
}

export type RepeatMode = 'off' | 'all' | 'one';

export type ThemePreset = 'obsidian-violet' | 'midnight-electric' | 'oled-pure';

export interface AppSettings {
  theme: ThemePreset;
  volume: number;
  keyboardShortcuts: boolean;
  autoPlayNext: boolean;
}

export type PageId =
  | 'beranda'
  | 'jelajahi'
  | 'semua-lagu'
  | 'album'
  | 'artis'
  | 'genre'
  | 'playlist'
  | 'favorit'
  | 'tentang'
  | 'pengaturan'
  | 'admin';

export interface NavigationState {
  page: PageId;
  selectedAlbum?: string;
  selectedArtist?: string;
  selectedGenre?: string;
  selectedPlaylistId?: string;
}
