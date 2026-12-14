import React from 'react';

interface BrandLogoProps {
  compact?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({compact = false}) => {
  return (
    <div className="flex items-center gap-3 whitespace-nowrap shrink-0">
      <svg
        width={compact ? 30 : 34}
        height={compact ? 30 : 34}
        viewBox="0 0 512 512"
        fill="none"
        aria-hidden="true"
        className="shrink-0 rounded-lg"
      >
        <defs>
          <linearGradient id="logoBg" x1="0" y1="0" x2="512" y2="512" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#140E26" />
            <stop offset="100%" stopColor="#0B1633" />
          </linearGradient>
          <linearGradient id="logoAccent" x1="120" y1="110" x2="392" y2="402" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#8B5CF6" />
            <stop offset="100%" stopColor="#2563EB" />
          </linearGradient>
        </defs>
        <rect width="512" height="512" rx="112" fill="url(#logoBg)" />
        <rect
          x="16"
          y="16"
          width="480"
          height="480"
          rx="98"
          stroke="#FFFFFF"
          strokeOpacity="0.12"
          strokeWidth="4"
        />
        <circle cx="256" cy="256" r="142" stroke="url(#logoAccent)" strokeWidth="26" />
        <path d="M222 192V320L328 256L222 192Z" fill="url(#logoAccent)" />
        <path d="M178 220V292" stroke="#A78BFA" strokeWidth="16" strokeLinecap="round" />
        <path d="M354 204V308" stroke="#60A5FA" strokeWidth="16" strokeLinecap="round" />
      </svg>
      <span className="font-display text-base font-bold tracking-tight text-zinc-100 whitespace-nowrap">
        LIMPO&apos;S MUSIC PLAYER
      </span>
    </div>
  );
};
