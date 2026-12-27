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
  { bg: string; ink: string; accent: string; spine: string; rule: string }
> = {
  forest: {
    bg: '#224739',
    ink: '#f3f2ec',
    accent: '#98b4a4',
    spine: '#183329',
    rule: 'rgba(243, 242, 236, 0.26)',
  },
  slate: {
    bg: '#47657a',
    ink: '#f4f6f7',
    accent: '#c0d1dc',
    spine: '#344c5d',
    rule: 'rgba(244, 246, 247, 0.28)',
  },
  cobalt: {
    bg: '#2b3a55',
    ink: '#f2f3f5',
    accent: '#aeb9cc',
    spine: '#1e2a3f',
    rule: 'rgba(242, 243, 245, 0.24)',
  },
  plum: {
    bg: '#4a2e38',
    ink: '#f5f1f2',
    accent: '#d4b8c0',
    spine: '#362028',
    rule: 'rgba(245, 241, 242, 0.26)',
  },
  graphite: {
    bg: '#34383b',
    ink: '#f4f4f2',
    accent: '#b7bcc0',
    spine: '#242729',
    rule: 'rgba(244, 244, 242, 0.24)',
  },
  stone: {
    bg: '#6d6b64',
    ink: '#f8f7f3',
    accent: '#dcd9cf',
    spine: '#54524c',
    rule: 'rgba(248, 247, 243, 0.30)',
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
        className={`relative aspect-[3/4] w-full overflow-hidden bg-surface-muted ${className}`}
      >
        <img
          src={coverImage}
          alt={`Cover of ${title} by ${author}`}
          referrerPolicy="no-referrer"
          onError={() => setImageFailed(true)}
          className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.02]"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative aspect-[3/4] w-full overflow-hidden bg-surface-muted flex items-center justify-center ${
        compact ? 'p-2' : 'p-6 sm:p-7'
      } ${className}`}
    >
      <div
        className="relative h-full w-full cloth-grain flex flex-col justify-between overflow-hidden rounded-[2px] shadow-[0_8px_20px_-6px_rgba(24,24,27,0.28)]"
        style={{ backgroundColor: theme.bg, color: theme.ink }}
      >
        {/* Bound spine crease */}
        <div
          className="absolute inset-y-0 left-0 w-[8%]"
          style={{ backgroundColor: theme.spine }}
          aria-hidden="true"
        />
        <div
          className="absolute inset-y-0 left-[8%] w-px"
          style={{ backgroundColor: 'rgba(255,255,255,0.12)' }}
          aria-hidden="true"
        />

        {/* Hairline inner frame */}
        <div
          className={`relative z-10 flex h-full flex-col justify-between pl-[15%] pr-[10%] ${
            compact ? 'py-2' : 'py-5'
          }`}
        >
          <div
            className="flex h-full flex-col justify-between border px-3 py-4"
            style={{ borderColor: theme.rule }}
          >
            {!compact ? (
              <>
                <div className="space-y-2">
                  <p
                    className="text-[10px] tracking-[0.14em] uppercase truncate"
                    style={{ color: theme.accent }}
                  >
                    {author}
                  </p>
                  <div
                    className="h-px w-8"
                    style={{ backgroundColor: theme.rule }}
                  />
                  <h4 className="font-display text-[17px] leading-[1.2] font-normal tracking-[-0.01em] line-clamp-4">
                    {title}
                  </h4>
                </div>
                <div className="flex items-center justify-between pt-2">
                  <span
                    className="text-[9px] tracking-[0.16em] uppercase"
                    style={{ color: theme.accent }}
                  >
                    FolioLoop
                  </span>
                  <BookOpen
                    className="h-3.5 w-3.5 opacity-60"
                    aria-hidden="true"
                  />
                </div>
              </>
            ) : (
              <div className="flex h-full items-center justify-center">
                <BookOpen
                  className="h-4 w-4 opacity-75"
                  aria-hidden="true"
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
