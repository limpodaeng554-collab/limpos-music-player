import {Track} from '../types/music';

const VALID_TRACK_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

export function buildTrackShareUrl(trackId: string): string {
  if (typeof window === 'undefined') {
    return `?lagu=${encodeURIComponent(trackId)}`;
  }
  try {
    const url = new URL(window.location.href);
    url.searchParams.delete('track');
    url.searchParams.set('lagu', trackId);
    url.hash = '';
    return url.toString();
  } catch {
    return `${window.location.origin}${window.location.pathname}?lagu=${encodeURIComponent(trackId)}`;
  }
}

export function buildTrackShareMessage(track: Track, siteName?: string): string {
  const brand = siteName?.trim() || "LIMPO'S MUSIC PLAYER";
  return `Dengarkan "${track.title}" oleh ${track.artist} di ${brand}`;
}

export function getSharedTrackIdFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const raw = (params.get('lagu') || params.get('track') || '').trim();
    return VALID_TRACK_ID_RE.test(raw) ? raw : null;
  } catch {
    return null;
  }
}

export function clearSharedTrackQueryParam(): void {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    if (!url.searchParams.has('lagu') && !url.searchParams.has('track')) {
      return;
    }
    url.searchParams.delete('lagu');
    url.searchParams.delete('track');
    window.history.replaceState({}, '', url.toString());
  } catch {
    // Ignore history restrictions
  }
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }

  if (typeof document !== 'undefined') {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const copied = document.execCommand('copy');
      document.body.removeChild(textarea);
      return copied;
    } catch {
      return false;
    }
  }

  return false;
}

export function supportsNativeWebShare(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.share === 'function';
}

export async function shareTrackNatively(
  track: Track,
  siteName?: string,
): Promise<'shared' | 'cancelled' | 'unsupported'> {
  if (!supportsNativeWebShare()) {
    return 'unsupported';
  }
  const url = buildTrackShareUrl(track.id);
  const text = buildTrackShareMessage(track, siteName);
  try {
    await navigator.share({
      title: `${track.title} — ${track.artist}`,
      text,
      url,
    });
    return 'shared';
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return 'cancelled';
    }
    return 'unsupported';
  }
}
