import React, {useEffect, useState} from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  MessageCircle,
  Send,
  Share2,
  X,
} from 'lucide-react';
import {useLibrary} from '../context/LibraryContext';
import {
  APP_SHARE_DESCRIPTION,
  APP_SHARE_TITLE,
  APP_SHARE_URL,
  buildAppShareMessage,
  buildAppSocialShareUrls,
  copyAppShareText,
} from '../utils/shareApp';
import {BrandLogo} from './BrandLogo';

interface ShareAppModalProps {
  open: boolean;
  onClose: () => void;
}

export const ShareAppModal: React.FC<ShareAppModalProps> = ({open, onClose}) => {
  const {showToast} = useLibrary();
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedFull, setCopiedFull] = useState(false);

  useEffect(() => {
    if (!open) return;
    setCopiedLink(false);
    setCopiedFull(false);
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const socialUrls = buildAppSocialShareUrls();
  const fullText = `${buildAppShareMessage()}\n${APP_SHARE_URL}`;

  const handleCopyLink = async () => {
    const ok = await copyAppShareText(APP_SHARE_URL);
    if (ok) {
      setCopiedLink(true);
      showToast('Tautan aplikasi berhasil disalin.');
      window.setTimeout(() => setCopiedLink(false), 2200);
    } else {
      showToast('Salin tautan secara manual dari kotak URL.');
    }
  };

  const handleCopyFull = async () => {
    const ok = await copyAppShareText(fullText);
    if (ok) {
      setCopiedFull(true);
      showToast('Pesan & tautan aplikasi berhasil disalin.');
      window.setTimeout(() => setCopiedFull(false), 2200);
    } else {
      showToast('Gagal menyalin otomatis. Gunakan kotak tautan di atas.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-app-heading"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-white/10 bg-[#111116] p-6 text-zinc-100 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4">
          <h3 id="share-app-heading" className="font-display text-base font-semibold text-white">
            Bagikan Aplikasi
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

        <div className="rounded-xl border border-white/[0.08] bg-[#09090B] p-4 space-y-2.5">
          <BrandLogo compact />
          <p className="text-xs leading-relaxed text-zinc-300">{APP_SHARE_DESCRIPTION}</p>
          <p className="text-[11px] font-medium text-violet-300 truncate">{APP_SHARE_TITLE}</p>
        </div>

        <div className="space-y-2">
          <label htmlFor="share-app-url" className="block text-xs font-medium text-zinc-400">
            Salin Link Aplikasi
          </label>
          <div className="flex items-center gap-2">
            <input
              id="share-app-url"
              type="text"
              readOnly
              value={APP_SHARE_URL}
              onFocus={(e) => e.currentTarget.select()}
              className="flex-1 min-w-0 rounded-lg border border-white/10 bg-[#09090B] px-3.5 py-2.5 text-xs text-zinc-200 font-mono-tabular focus:border-violet-500 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => void handleCopyLink()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-4 py-2.5 text-xs font-medium text-white hover:bg-violet-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedLink ? <Check size={14} /> : <Copy size={14} />}
              <span>{copiedLink ? 'Tersalin' : 'Salin Link'}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 text-xs">
          <a
            href={socialUrls.whatsapp}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2.5 font-medium text-emerald-200 hover:bg-emerald-500/20 transition-colors whitespace-nowrap"
          >
            <MessageCircle size={14} />
            <span>WhatsApp</span>
            <ExternalLink size={11} className="opacity-70" />
          </a>
          <a
            href={socialUrls.telegram}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-sky-500/30 bg-sky-500/10 px-3 py-2.5 font-medium text-sky-200 hover:bg-sky-500/20 transition-colors whitespace-nowrap"
          >
            <Send size={14} />
            <span>Telegram</span>
            <ExternalLink size={11} className="opacity-70" />
          </a>
          <a
            href={socialUrls.facebook}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-blue-500/30 bg-blue-500/10 px-3 py-2.5 font-medium text-blue-200 hover:bg-blue-500/20 transition-colors whitespace-nowrap"
          >
            <Share2 size={14} />
            <span>Facebook</span>
            <ExternalLink size={11} className="opacity-70" />
          </a>
        </div>

        <div className="flex items-center justify-between gap-2.5 pt-3 border-t border-white/[0.08]">
          <button
            type="button"
            onClick={() => void handleCopyFull()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-zinc-200 hover:bg-white/[0.08] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copiedFull ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
            <span>{copiedFull ? 'Pesan Tersalin' : 'Salin Pesan & Link'}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-3.5 py-2 text-xs font-medium text-zinc-400 hover:bg-white/[0.05] hover:text-white transition-colors cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};
