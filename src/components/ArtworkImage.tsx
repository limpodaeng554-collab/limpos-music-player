import React, {useEffect, useState} from 'react';
import {Disc3} from 'lucide-react';
import {resolveAssetUrl} from '../utils/catalog';

interface ArtworkImageProps {
  src?: string;
  alt: string;
  className?: string;
  iconSize?: number;
}

export const ArtworkImage: React.FC<ArtworkImageProps> = ({
  src,
  alt,
  className = '',
  iconSize = 24,
}) => {
  const [hasError, setHasError] = useState(false);
  const resolved = src ? resolveAssetUrl(src) : '';

  useEffect(() => {
    setHasError(false);
  }, [src]);

  if (!resolved || hasError) {
    return (
      <div
        className={`flex items-center justify-center bg-gradient-to-br from-[#19152b] via-[#101322] to-[#0b0b10] text-violet-300/70 ${className}`}
        aria-label={alt}
      >
        <Disc3 size={iconSize} strokeWidth={1.6} />
      </div>
    );
  }

  return (
    <img
      src={resolved}
      alt={alt}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={`object-cover bg-[#111116] ${className}`}
    />
  );
};
