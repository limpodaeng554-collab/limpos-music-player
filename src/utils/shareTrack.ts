import {Track} from '../types/music';
import {resolveAssetUrl} from './catalog';

const VALID_TRACK_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

export const OFFICIAL_PUBLIC_APP_URL =
  'https://limpodaeng554-collab.github.io/limpos-music-player/';

export const DEFAULT_SHARE_WORKER_URL =
  'https://limpos-music-share.limpodaeng554.workers.dev/';

function sanitizePublicBaseUrl(raw?: string | null): string | null {
  const trimmed = (raw || '').trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    const host = parsed.hostname.toLowerCase();
    // Never allow AI Studio preview, Cloud Run, or localhost URLs in public share links
    if (
      host.endsWith('.run.app') ||
      host.includes('aistudio.google.com') ||
      host.includes('googleusercontent.com') ||
      host === 'localhost' ||
      host === '127.0.0.1'
    ) {
      return null;
    }
    parsed.search = '';
    parsed.hash = '';
    return parsed.toString();
  } catch {
    return null;
  }
}

export function getShareWorkerBaseUrl(): string | null {
  const envWorker =
    typeof import.meta !== 'undefined' && import.meta.env
      ? (import.meta.env.VITE_SHARE_WORKER_URL as string | undefined)
      : undefined;
  return sanitizePublicBaseUrl(envWorker) || sanitizePublicBaseUrl(DEFAULT_SHARE_WORKER_URL);
}

export function isShareWorkerConfigured(): boolean {
  return getShareWorkerBaseUrl() !== null;
}

export function buildTrackDirectAppUrl(trackId: string): string {
  const url = new URL(OFFICIAL_PUBLIC_APP_URL);
  url.searchParams.set('lagu', trackId);
  return url.toString();
}

function normalizeShareVersion(updatedAt?: number | string | null): string | null {
  if (typeof updatedAt === 'number') {
    if (Number.isFinite(updatedAt) && updatedAt > 0) {
      return String(Math.floor(updatedAt));
    }
    return null;
  }
  if (typeof updatedAt === 'string') {
    const trimmed = updatedAt.trim();
    if (/^[0-9]{1,20}$/.test(trimmed) && Number(trimmed) > 0) {
      return trimmed;
    }
  }
  return null;
}

export function buildTrackShareUrl(
  trackId: string,
  updatedAt?: number | string | null,
): string {
  const workerBase = getShareWorkerBaseUrl();
  const base = workerBase || OFFICIAL_PUBLIC_APP_URL;
  const versionParam = normalizeShareVersion(updatedAt);
  try {
    const url = new URL(base);
    url.searchParams.delete('track');
    url.searchParams.set('lagu', trackId);
    if (versionParam) {
      url.searchParams.set('v', versionParam);
    } else {
      url.searchParams.delete('v');
    }
    url.hash = '';
    return url.toString();
  } catch {
    const normalized = base.endsWith('/') ? base : `${base}/`;
    const vSuffix = versionParam ? `&v=${encodeURIComponent(versionParam)}` : '';
    return `${normalized}?lagu=${encodeURIComponent(trackId)}${vSuffix}`;
  }
}

export function buildTrackShareMessage(track: Track, siteName?: string): string {
  const brand = siteName?.trim() || "LIMPO'S MUSIC PLAYER";
  return `${track.title} — ${track.artist}\nDengarkan lagu ini di ${brand}`;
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
    if (
      !url.searchParams.has('lagu') &&
      !url.searchParams.has('track') &&
      !url.searchParams.has('v') &&
      !url.searchParams.has('cb') &&
      !url.searchParams.has('t')
    ) {
      return;
    }
    url.searchParams.delete('lagu');
    url.searchParams.delete('track');
    url.searchParams.delete('v');
    url.searchParams.delete('cb');
    url.searchParams.delete('t');
    window.history.replaceState({}, '', url.toString());
  } catch {
    // Ignore history restrictions
  }
}

export function resolveAbsoluteTrackCoverUrl(coverPath: string): string {
  const trimmed = (coverPath || '').trim();
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed.replace(/^http:\/\//i, 'https://');
  }
  const resolved = resolveAssetUrl(trimmed) || 'pwa-512x512.png';
  if (/^https?:\/\//i.test(resolved)) {
    return resolved.replace(/^http:\/\//i, 'https://');
  }
  const cleanRelative = resolved.replace(/^\.?\//, '');
  try {
    return new URL(cleanRelative, OFFICIAL_PUBLIC_APP_URL).toString();
  } catch {
    return `${OFFICIAL_PUBLIC_APP_URL}${cleanRelative}`;
  }
}

function setMetaContent(attr: 'name' | 'property', key: string, content: string): void {
  if (typeof document === 'undefined') return;
  let meta = document.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!meta) {
    meta = document.createElement('meta');
    meta.setAttribute(attr, key);
    document.head.appendChild(meta);
  }
  meta.setAttribute('content', content);
}

export function updateDocumentTrackMeta(track: Track | null, siteName?: string): void {
  if (typeof document === 'undefined') return;
  const brand = siteName?.trim() || "LIMPO'S MUSIC PLAYER";
  if (!track) {
    document.title = brand;
    return;
  }

  const pageTitle = `${track.title} — ${track.artist} | ${brand}`;
  const ogTitle = `${track.title} — ${track.artist}`;
  const description = `Dengarkan lagu ini di ${brand} · ${track.title} oleh ${track.artist}`;
  const coverUrl = resolveAbsoluteTrackCoverUrl(track.cover);
  const shareUrl = buildTrackShareUrl(track.id, track.updatedAt);

  document.title = pageTitle;
  setMetaContent('name', 'description', description);
  setMetaContent('property', 'og:site_name', brand);
  setMetaContent('property', 'og:type', 'music.song');
  setMetaContent('property', 'og:title', ogTitle);
  setMetaContent('property', 'og:description', description);
  setMetaContent('property', 'og:url', shareUrl);
  setMetaContent('name', 'twitter:title', ogTitle);
  setMetaContent('name', 'twitter:description', description);
  if (coverUrl) {
    setMetaContent('property', 'og:image', coverUrl);
    setMetaContent('name', 'twitter:image', coverUrl);
  }
}

function slugifyFileName(raw: string): string {
  const clean = raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return clean || 'cover-lagu';
}

function loadImageWithCors(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Gagal memuat gambar cover'));
    img.src = url;
  });
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export async function createTrackCoverShareFile(
  track: Track,
  siteName?: string,
): Promise<File | null> {
  if (typeof document === 'undefined') return null;

  const coverUrl = resolveAbsoluteTrackCoverUrl(track.cover);
  const fileBase = slugifyFileName(`${track.title}-${track.artist}`);

  try {
    const size = 900;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    // Background fill
    ctx.fillStyle = '#09090B';
    ctx.fillRect(0, 0, size, size);

    if (coverUrl) {
      const img = await loadImageWithCors(coverUrl);
      const scale = Math.max(size / img.width, size / img.height);
      const drawW = img.width * scale;
      const drawH = img.height * scale;
      const offsetX = (size - drawW) / 2;
      const offsetY = (size - drawH) / 2;
      ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
    }

    // Bottom dark gradient for crisp typography readability
    const grad = ctx.createLinearGradient(0, size * 0.42, 0, size);
    grad.addColorStop(0, 'rgba(9, 9, 11, 0)');
    grad.addColorStop(0.55, 'rgba(9, 9, 11, 0.72)');
    grad.addColorStop(1, 'rgba(9, 9, 11, 0.96)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, size * 0.42, size, size * 0.58);

    // Subtle badge strip at bottom-left
    const brand = siteName?.trim() || "LIMPO'S MUSIC PLAYER";
    ctx.fillStyle = 'rgba(139, 92, 246, 0.92)';
    drawRoundedRectPath(ctx, 56, size - 210, 260, 34, 17);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '600 18px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(brand.slice(0, 24), 74, size - 187);

    // Track title & artist
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 44px "Outfit", "Plus Jakarta Sans", system-ui, sans-serif';
    const titleText = track.title.length > 30 ? `${track.title.slice(0, 29)}…` : track.title;
    ctx.fillText(titleText, 56, size - 118);

    ctx.fillStyle = '#D4D4D8';
    ctx.font = '500 26px "Plus Jakarta Sans", system-ui, sans-serif';
    const subText = `${track.artist} · ${track.album}`.slice(0, 44);
    ctx.fillText(subText, 56, size - 72);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/png', 0.92),
    );
    if (blob) {
      return new File([blob], `${fileBase}.png`, {type: 'image/png'});
    }
  } catch {
    // Fallback to raw cover image fetch if canvas is blocked
  }

  if (coverUrl) {
    try {
      const resp = await fetch(coverUrl, {mode: 'cors'});
      if (resp.ok) {
        const blob = await resp.blob();
        if (blob.type.startsWith('image/')) {
          const ext = blob.type.includes('png') ? 'png' : 'jpg';
          return new File([blob], `${fileBase}.${ext}`, {type: blob.type});
        }
      }
    } catch {
      // Ignore CORS fetch error
    }
  }

  return null;
}

export async function downloadTrackCoverCard(track: Track, siteName?: string): Promise<boolean> {
  if (typeof document === 'undefined') return false;
  const file = await createTrackCoverShareFile(track, siteName);
  if (!file) return false;

  const objectUrl = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
  return true;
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
  const url = buildTrackShareUrl(track.id, track.updatedAt);
  const text = buildTrackShareMessage(track, siteName);
  const title = `${track.title} — ${track.artist}`;

  // Try attaching cover card image file along with the link when supported
  try {
    const coverFile = await createTrackCoverShareFile(track, siteName);
    if (
      coverFile &&
      typeof navigator.canShare === 'function' &&
      navigator.canShare({files: [coverFile]})
    ) {
      await navigator.share({
        title,
        text: `${text}\n${url}`,
        url,
        files: [coverFile],
      });
      return 'shared';
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return 'cancelled';
    }
    // Fall back to link-only Web Share below
  }

  try {
    await navigator.share({
      title,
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
