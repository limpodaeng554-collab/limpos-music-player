import React from 'react';
import {RefreshCw} from 'lucide-react';
import {useLibrary} from '../context/LibraryContext';
import {
  applyAppUpdate,
  checkForAppUpdate,
  usePWAUpdate,
} from '../utils/pwaUpdater';

interface PWAUpdateButtonProps {
  variant?: 'header' | 'sidebar';
  onAfterAction?: () => void;
}

export const PWAUpdateButton: React.FC<PWAUpdateButtonProps> = ({
  variant = 'header',
  onAfterAction,
}) => {
  const pwaUpdate = usePWAUpdate();
  const {reloadCatalog, showToast} = useLibrary();

  const hasReadyUpdate = pwaUpdate.needRefresh || pwaUpdate.pendingReload;

  const handleClick = async () => {
    if (hasReadyUpdate) {
      await applyAppUpdate();
      onAfterAction?.();
      return;
    }
    const [result] = await Promise.all([checkForAppUpdate(), reloadCatalog()]);
    showToast(result.message);
    onAfterAction?.();
  };

  if (variant === 'sidebar') {
    return (
      <button
        type="button"
        disabled={pwaUpdate.checking}
        onClick={() => void handleClick()}
        className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer border ${
          hasReadyUpdate
            ? 'border-emerald-500/40 bg-emerald-600/15 text-emerald-200 hover:bg-emerald-600/25'
            : 'border-white/[0.08] bg-white/[0.03] text-zinc-200 hover:bg-white/[0.07]'
        } disabled:opacity-50`}
      >
        <RefreshCw
          size={17}
          className={`${hasReadyUpdate ? 'text-emerald-400' : 'text-violet-400'} ${
            pwaUpdate.checking ? 'animate-spin' : ''
          }`}
        />
        <span className="truncate">
          {hasReadyUpdate
            ? 'Terapkan Pembaruan'
            : pwaUpdate.checking
              ? 'Memeriksa Pembaruan...'
              : 'Perbarui Aplikasi'}
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      disabled={pwaUpdate.checking}
      onClick={() => void handleClick()}
      title="Periksa pembaruan aplikasi dan sinkronkan katalog terbaru"
      aria-label="Perbarui Aplikasi"
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 min-h-[36px] ${
        hasReadyUpdate
          ? 'bg-emerald-600 text-white hover:bg-emerald-500'
          : 'border border-white/[0.1] bg-white/[0.03] text-zinc-300 hover:bg-white/[0.08] hover:text-white'
      }`}
    >
      <RefreshCw size={13} className={pwaUpdate.checking ? 'animate-spin' : ''} />
      <span className="hidden sm:inline">
        {hasReadyUpdate
          ? 'Update Tersedia'
          : pwaUpdate.checking
            ? 'Memeriksa...'
            : 'Perbarui Aplikasi'}
      </span>
      <span className="sm:hidden">
        {hasReadyUpdate ? 'Update' : 'Perbarui'}
      </span>
    </button>
  );
};
