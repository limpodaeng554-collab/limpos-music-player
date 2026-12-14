import React, {useEffect, useMemo, useState} from 'react';
import {Check, Copy, ExternalLink, MessageCircle, Send, Share2, X} from 'lucide-react';
import {useLibrary} from '../context/LibraryContext';
import {Track} from '../types/music';
import {formatDuration} from '../utils/catalog';
import {
  buildTrackShareMessage,
  buildTrackShareUrl,
  copyTextToClipboard,
  shareTrackNatively,
  supportsNativeWebShare,
} from '../utils/shareTrack';
import {ArtworkImage} from './ArtworkImage';

interface ShareTrackModalProps {
  track: Track | null;
  onClose: () => void;
}

export const ShareTrackModal: React.FC<ShareTrackModalProps> = ({track, onClose}) => {
  const {siteBranding, showToast} = useLibrary();
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedFull, setCopiedFull] = useState(false);

  const shareUrl = useMemo(
    () => (track ? buildTrackShareUrl(track.id) : ''),
    [track],
  );
  const shareText = useMemo(
    () => (track ? buildTrackShareMessage(track, siteBranding.siteName) : ''),
    [track, siteBranding.siteName],
  );

  useEffect(() => {
    setCopiedLink(false);
    setCopiedFull(false);
  }, [track]);

  useEffect(() => {
    if (!track) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [track, onClose]);

  if (!track) return null;

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(`${shareText}\n${shareUrl}`)}`;
  const telegramHref = `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(shareText)}`;
  const canNativeShare = supportsNativeWebShare();

  const handleCopyUrl = async () => {
    const ok = await copyTextToClipboard(shareUrl);
    if (ok) {
      setCopiedLink(true);
      showToast(`Tautan lagu "${track.title}" disalin.`);
      window.setTimeout(() => setCopiedLink(false), 2200);
    } else {
      showToast('Salin tautan secara manual dari kotak URL.');
    }
  };

  const handleCopyMessageAndUrl = async () => {
    const ok = await copyTextToClipboard(`${shareText}\n${shareUrl}`);
    if (ok) {
      setCopiedFull(true);
      showToast(`Pesan & tautan "${track.title}" disalin.`);
      window.setTimeout(() => setCopiedFull(false), 2200);
    } else {
      showToast('Gagal menyalin otomatis. Gunakan kotak tautan di atas.');
    }
  };

  const handleNativeShare = async () => {
    const status = await shareTrackNatively(track, siteBranding.siteName);
    if (status === 'shared') {
      showToast(`"${track.title}" dibagikan.`);
      onClose();
    } else if (status === 'unsupported') {
      await handleCopyUrl();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-track-heading"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-white/10 bg-[#111116] p-6 text-zinc-100 shadow-2xl space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <ArtworkImage
              src={track.cover}
              alt={track.title}
              className="h-14 w-14 rounded-xl border border-white/10 shrink-0"
              iconSize={22}
            />
            <div className="min-w-0">
              <h3 id="share-track-heading" className="font-display text-base font-semibold truncate">
                Bagikan Lagu
              </h3>
              <p className="text-sm font-medium text-white truncate">{track.title}</p>
              <p className="text-xs text-zinc-400 truncate">
                {track.artist} · {track.album} ·{' '}
                <span className="font-mono-tabular">{formatDuration(track.duration)}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-zinc-400 hover:bg-white/5 hover:text-white transition-colors shrink-0 cursor-pointer"
            aria-label="Tutup"
          >
            <X size={18} />
          </button>
        </div>

        <div className="space-y-2">
          <label htmlFor="share-track-url" className="block text-xs font-medium text-zinc-400">
            Tautan Langsung Lagu
          </label>
          <div className="flex items-center gap-2">
            <input
              id="share-track-url"
              type="text"
              readOnly
              value={shareUrl}
              onFocus={(e) => e.currentTarget.select()}
              className="flex-1 min-w-0 rounded-xl border border-white/10 bg-[#09090B] px-3.5 py-2.5 text-xs text-zinc-200 font-mono-tabular focus:border-violet-500 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => void handleCopyUrl()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-violet-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedLink ? <Check size={14} /> : <Copy size={14} />}
              <span>{copiedLink ? 'Tersalin' : 'Salin Link'}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 text-xs">
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 font-medium text-emerald-200 hover:bg-emerald-500/20 transition-colors whitespace-nowrap"
          >
            <MessageCircle size={15} />
            <span>WhatsApp</span>
            <ExternalLink size={12} className="opacity-70" />
          </a>
          <a
            href={telegramHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-sky-500/30 bg-sky-500/10 px-3.5 py-2.5 font-medium text-sky-200 hover:bg-sky-500/20 transition-colors whitespace-nowrap"
          >
            <Send size={15} />
            <span>Telegram</span>
            <ExternalLink size={12} className="opacity-70" />
          </a>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-white/[0.08]">
          <button
            type="button"
            onClick={() => void handleCopyMessageAndUrl()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-zinc-200 hover:bg-white/[0.08] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copiedFull ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
            <span>{copiedFull ? 'Pesan Tersalin' : 'Salin Pesan & Link'}</span>
          </button>

          {canNativeShare && (
            <button
              type="button"
              onClick={() => void handleNativeShare()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 px-4 py-2 text-xs font-semibold text-white hover:opacity-95 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Share2 size={14} />
              <span>Bagikan Lewat Perangkat</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
