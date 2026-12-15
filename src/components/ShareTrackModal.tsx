import React, {useEffect, useMemo, useState} from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  MessageCircle,
  Send,
  Share2,
  X,
} from 'lucide-react';
import {useLibrary} from '../context/LibraryContext';
import {Track} from '../types/music';
import {formatDuration, formatPlayCount} from '../utils/catalog';
import {
  buildTrackShareMessage,
  buildTrackShareUrl,
  copyTextToClipboard,
  downloadTrackCoverCard,
  isShareWorkerConfigured,
  shareTrackNatively,
  supportsNativeWebShare,
} from '../utils/shareTrack';
import {ArtworkImage} from './ArtworkImage';

interface ShareTrackModalProps {
  track: Track | null;
  onClose: () => void;
}

export const ShareTrackModal: React.FC<ShareTrackModalProps> = ({track, onClose}) => {
  const {siteBranding, firestoreTrackIds, trackMap, showToast} = useLibrary();
  const liveTrack = useMemo(
    () => (track ? trackMap.get(track.id) || track : null),
    [track, trackMap],
  );
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedFull, setCopiedFull] = useState(false);
  const [downloadingCard, setDownloadingCard] = useState(false);
  const workerConfigured = isShareWorkerConfigured();

  const shareUrl = useMemo(
    () => (liveTrack ? buildTrackShareUrl(liveTrack.id, liveTrack.updatedAt) : ''),
    [liveTrack],
  );
  const shareText = useMemo(
    () => (liveTrack ? buildTrackShareMessage(liveTrack, siteBranding.siteName) : ''),
    [liveTrack, siteBranding.siteName],
  );
  const shareDomain = useMemo(() => {
    try {
      return new URL(shareUrl).hostname;
    } catch {
      return '';
    }
  }, [shareUrl]);

  useEffect(() => {
    setCopiedLink(false);
    setCopiedFull(false);
    setDownloadingCard(false);
  }, [liveTrack?.id, liveTrack?.updatedAt]);

  useEffect(() => {
    if (!liveTrack) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [liveTrack, onClose]);

  if (!liveTrack) return null;

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(`${shareText}\n${shareUrl}`)}`;
  const telegramHref = `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(shareText)}`;
  const canNativeShare = supportsNativeWebShare();

  const handleCopyUrl = async () => {
    const ok = await copyTextToClipboard(shareUrl);
    if (ok) {
      setCopiedLink(true);
      showToast(`Tautan lagu "${liveTrack.title}" disalin.`);
      window.setTimeout(() => setCopiedLink(false), 2200);
    } else {
      showToast('Salin tautan secara manual dari kotak URL.');
    }
  };

  const handleCopyMessageAndUrl = async () => {
    const ok = await copyTextToClipboard(`${shareText}\n${shareUrl}`);
    if (ok) {
      setCopiedFull(true);
      showToast(`Pesan & tautan "${liveTrack.title}" disalin.`);
      window.setTimeout(() => setCopiedFull(false), 2200);
    } else {
      showToast('Gagal menyalin otomatis. Gunakan kotak tautan di atas.');
    }
  };

  const handleNativeShare = async () => {
    const status = await shareTrackNatively(liveTrack, siteBranding.siteName);
    if (status === 'shared') {
      showToast(`"${liveTrack.title}" beserta gambar cover dibagikan.`);
      onClose();
    } else if (status === 'unsupported') {
      await handleCopyUrl();
    }
  };

  const handleDownloadCoverCard = async () => {
    setDownloadingCard(true);
    try {
      const ok = await downloadTrackCoverCard(liveTrack, siteBranding.siteName);
      if (ok) {
        showToast(`Gambar cover "${liveTrack.title}" berhasil diunduh.`);
      } else {
        showToast('Gambar cover tidak dapat diunduh dari sumber saat ini.');
      }
    } finally {
      setDownloadingCard(false);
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
        className="w-full max-w-md rounded-2xl border border-white/10 bg-[#111116] p-6 text-zinc-100 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4">
          <h3 id="share-track-heading" className="font-display text-base font-semibold text-white">
            Bagikan Lagu
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-zinc-400 hover:bg-white/5 hover:text-white transition-colors shrink-0 cursor-pointer"
            aria-label="Tutup"
          >
            <X size={18} />
          </button>
        </div>

        {/* Rich Social Link Preview Card (Cover + Title + Artist + App Name) */}
        <div className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#09090B]">
          <div className="relative h-40 w-full overflow-hidden bg-zinc-900">
            <ArtworkImage
              src={liveTrack.cover}
              alt={liveTrack.title}
              className="h-full w-full object-cover"
              iconSize={40}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
            <div className="absolute bottom-3 left-3.5 right-3.5">
              <p className="text-[11px] font-medium text-violet-300 truncate">
                {siteBranding.siteName || "LIMPO'S MUSIC PLAYER"}
              </p>
              <p className="text-sm font-semibold text-white truncate">{liveTrack.title}</p>
              <p className="text-xs text-zinc-300 truncate">
                {liveTrack.artist} · {liveTrack.album} ·{' '}
                <span className="font-mono-tabular">{formatDuration(liveTrack.duration)}</span>
                {firestoreTrackIds.has(liveTrack.id) && (
                  <span className="font-mono-tabular text-violet-300">
                    {' '}
                    · {formatPlayCount(liveTrack.playCount ?? 0)}
                  </span>
                )}
              </p>
            </div>
          </div>
          <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-[11px] text-zinc-400">
            <span className="truncate">
              Dengarkan lagu ini di {siteBranding.siteName || "LIMPO'S MUSIC PLAYER"}
              {shareDomain ? ` · ${shareDomain}` : ''}
            </span>
            <button
              type="button"
              disabled={downloadingCard}
              onClick={() => void handleDownloadCoverCard()}
              className="inline-flex items-center gap-1 text-violet-300 hover:text-violet-200 font-medium whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <Download size={12} />
              <span>{downloadingCard ? 'Menyimpan...' : 'Simpan Cover'}</span>
            </button>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="share-track-url" className="block text-xs font-medium text-zinc-400">
              Tautan Bagikan Lagu
            </label>
            <span className="text-[11px] text-zinc-500">
              {workerConfigured ? 'Preview OG Worker aktif' : 'Tautan langsung GitHub Pages'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <input
              id="share-track-url"
              type="text"
              readOnly
              value={shareUrl}
              onFocus={(e) => e.currentTarget.select()}
              className="flex-1 min-w-0 rounded-lg border border-white/10 bg-[#09090B] px-3.5 py-2.5 text-xs text-zinc-200 font-mono-tabular focus:border-violet-500 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => void handleCopyUrl()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-4 py-2.5 text-xs font-medium text-white hover:bg-violet-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 font-medium text-emerald-200 hover:bg-emerald-500/20 transition-colors whitespace-nowrap"
          >
            <MessageCircle size={15} />
            <span>WhatsApp</span>
            <ExternalLink size={12} className="opacity-70" />
          </a>
          <a
            href={telegramHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-sky-500/30 bg-sky-500/10 px-3.5 py-2.5 font-medium text-sky-200 hover:bg-sky-500/20 transition-colors whitespace-nowrap"
          >
            <Send size={15} />
            <span>Telegram</span>
            <ExternalLink size={12} className="opacity-70" />
          </a>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-3 border-t border-white/[0.08]">
          <button
            type="button"
            onClick={() => void handleCopyMessageAndUrl()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-zinc-200 hover:bg-white/[0.08] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copiedFull ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
            <span>{copiedFull ? 'Pesan Tersalin' : 'Salin Pesan & Link'}</span>
          </button>

          {canNativeShare && (
            <button
              type="button"
              onClick={() => void handleNativeShare()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 px-4 py-2 text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Share2 size={14} />
              <span>Bagikan Cover &amp; Link</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
