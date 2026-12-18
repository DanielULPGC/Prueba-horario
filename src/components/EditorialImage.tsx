import { useEffect, useState } from 'react';

interface EditorialImageProps {
  src: string;
  fallbackSrc?: string;
  alt: string;
  caption?: string;
  kicker?: string;
  aspectClass?: string;
  className?: string;
  bleedCrop?: boolean;
}

export function EditorialImage({
  src,
  fallbackSrc,
  alt,
  caption,
  kicker,
  aspectClass = 'aspect-[4/3]',
  className = '',
  bleedCrop = false,
}: EditorialImageProps) {
  const [currentSrc, setCurrentSrc] = useState(src);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setCurrentSrc(src);
    setFailed(false);
  }, [src]);

  const handleError = () => {
    if (fallbackSrc && currentSrc !== fallbackSrc) {
      setCurrentSrc(fallbackSrc);
    } else {
      setFailed(true);
    }
  };

  return (
    <figure
      className={`relative overflow-hidden rounded-lg bg-[#EDF4F0] border border-[#E2E8F0] ${aspectClass} ${className}`}
    >
      {!failed ? (
        <img
          src={currentSrc}
          alt={alt}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={handleError}
          className={`w-full h-full object-cover transition-transform duration-300 ${
            bleedCrop && currentSrc === src ? 'scale-[1.08]' : ''
          }`}
        />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#ECF6F2] via-[#F1F5F9] to-[#EDF4F9]">
          <span className="font-serif text-sm font-semibold text-[#1F5C48]">
            {kicker || 'Ilustración didáctica'}
          </span>
          <span className="text-xs text-[#475569] mt-1 max-w-xs">{alt}</span>
        </div>
      )}

      {(caption || kicker) && !failed && (
        <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/45 to-transparent px-4 pt-8 pb-3 text-white">
          {kicker && (
            <div className="font-mono text-[10px] tracking-wide text-white/85">
              {kicker}
            </div>
          )}
          {caption && (
            <div className="text-xs font-medium leading-snug text-white mt-0.5">
              {caption}
            </div>
          )}
        </figcaption>
      )}
    </figure>
  );
}
