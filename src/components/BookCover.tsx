import { useState } from 'react';
import { BookOpen } from 'lucide-react';
import { ClothTheme } from '../types';

interface BookCoverProps {
  title: string;
  author: string;
  coverImage?: string;
  clothTheme: ClothTheme;
  className?: string;
  compact?: boolean;
}

const THEME_STYLES: Record<
  ClothTheme,
  { bg: string; ink: string; accent: string; spine: string }
> = {
  forest: {
    bg: '#2E4A3D',
    ink: '#EDF5F0',
    accent: '#A7D7C5',
    spine: 'rgba(0, 0, 0, 0.25)',
  },
  slate: {
    bg: '#2C3E50',
    ink: '#ECF0F1',
    accent: '#BDC3C7',
    spine: 'rgba(0, 0, 0, 0.25)',
  },
  cobalt: {
    bg: '#111928',
    ink: '#F3F4F6',
    accent: '#93C5FD',
    spine: 'rgba(0, 0, 0, 0.3)',
  },
  plum: {
    bg: '#8C5A48',
    ink: '#FFF6EE',
    accent: '#EAD1C5',
    spine: 'rgba(0, 0, 0, 0.24)',
  },
  graphite: {
    bg: '#4A5568',
    ink: '#F7FAFC',
    accent: '#CBD5E0',
    spine: 'rgba(0, 0, 0, 0.25)',
  },
  stone: {
    bg: '#556B2F',
    ink: '#FAF9F6',
    accent: '#E2E8F0',
    spine: 'rgba(0, 0, 0, 0.24)',
  },
};

export function BookCover({
  title,
  author,
  coverImage,
  clothTheme,
  className = '',
  compact = false,
}: BookCoverProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const theme = THEME_STYLES[clothTheme] || THEME_STYLES.forest;

  if (coverImage && !imageFailed) {
    return (
      <div
        className={`relative aspect-[3/4] w-full overflow-hidden rounded-[4px] border border-line bg-surface-muted ${className}`}
      >
        <img
          src={coverImage}
          alt={`Cover of ${title} by ${author}`}
          referrerPolicy="no-referrer"
          onError={() => setImageFailed(true)}
          className="h-full w-full object-cover transition-transform duration-200 ease-out group-hover:scale-[1.03]"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative aspect-[3/4] w-full overflow-hidden rounded-[4px] border border-line bg-surface-muted flex items-center justify-center ${
        compact ? 'p-1.5' : ''
      } ${className}`}
    >
      <div
        className={`relative flex flex-col justify-between overflow-hidden rounded-[2px] cloth-grain shadow-[4px_6px_16px_rgba(0,0,0,0.2)] ${
          compact ? 'h-full w-full p-2' : 'h-[84%] w-[78%] p-4 pl-5'
        }`}
        style={{ backgroundColor: theme.bg, color: theme.ink }}
      >
        {/* Archival spine crease */}
        <div
          className={`absolute inset-y-0 left-0 ${compact ? 'w-[4px]' : 'w-[7px]'}`}
          style={{ backgroundColor: theme.spine }}
          aria-hidden="true"
        />

        {!compact ? (
          <>
            <p
              className="relative z-10 font-mono text-[10px] uppercase tracking-[0.06em] truncate"
              style={{ color: theme.accent }}
            >
              {author}
            </p>
            <h4 className="relative z-10 font-display text-[19px] leading-[1.16] font-bold line-clamp-4">
              {title}
            </h4>
            <div className="relative z-10 flex items-center justify-between">
              <span
                className="font-mono text-[9px] uppercase tracking-[0.12em]"
                style={{ color: theme.accent }}
              >
                FolioLoop
              </span>
              <BookOpen className="h-3 w-3 opacity-65" aria-hidden="true" />
            </div>
          </>
        ) : (
          <div className="relative z-10 flex h-full items-center justify-center">
            <BookOpen className="h-4 w-4 opacity-80" aria-hidden="true" />
          </div>
        )}
      </div>
    </div>
  );
}
