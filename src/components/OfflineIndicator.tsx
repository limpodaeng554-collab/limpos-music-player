import React from 'react';
import {WifiOff} from 'lucide-react';
import {useOnlineStatus} from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-center gap-2.5 border-b border-amber-500/20 bg-amber-950/60 px-4 py-2 text-xs text-amber-200"
    >
      <WifiOff size={14} className="shrink-0 text-amber-400" />
      <span>
        Mode Offline — Tampilan aplikasi dan playlist lokal tetap tersedia, namun pemutaran lagu
        baru memerlukan koneksi internet.
      </span>
    </div>
  );
};
