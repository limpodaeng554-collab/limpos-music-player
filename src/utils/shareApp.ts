import {copyTextToClipboard} from './shareTrack';

export const APP_SHARE_URL =
  'https://limpodaeng554-collab.github.io/limpos-music-player/';

export const APP_SHARE_TITLE = "LIMPO'S MUSIC PLAYER";

export const APP_SHARE_DESCRIPTION =
  "Pemutar musik online gratis. Dengarkan dan nikmati koleksi lagu di LIMPO'S MUSIC PLAYER.";

export function buildAppShareMessage(): string {
  return `${APP_SHARE_TITLE}\n${APP_SHARE_DESCRIPTION}`;
}

export function buildAppSharePayload() {
  return {
    title: APP_SHARE_TITLE,
    text: APP_SHARE_DESCRIPTION,
    url: APP_SHARE_URL,
  };
}

export function buildAppSocialShareUrls() {
  const fullMessage = `${APP_SHARE_TITLE}\n${APP_SHARE_DESCRIPTION}\n${APP_SHARE_URL}`;
  const telegramText = `${APP_SHARE_TITLE} — ${APP_SHARE_DESCRIPTION}`;
  return {
    whatsapp: `https://wa.me/?text=${encodeURIComponent(fullMessage)}`,
    telegram: `https://t.me/share/url?url=${encodeURIComponent(APP_SHARE_URL)}&text=${encodeURIComponent(telegramText)}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(APP_SHARE_URL)}&quote=${encodeURIComponent(APP_SHARE_DESCRIPTION)}`,
  };
}

export function supportsAppNativeShare(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.share === 'function';
}

export async function shareAppNatively(): Promise<'shared' | 'cancelled' | 'unsupported'> {
  if (!supportsAppNativeShare()) {
    return 'unsupported';
  }
  try {
    await navigator.share(buildAppSharePayload());
    return 'shared';
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return 'cancelled';
    }
    return 'unsupported';
  }
}

export {copyTextToClipboard as copyAppShareText};
