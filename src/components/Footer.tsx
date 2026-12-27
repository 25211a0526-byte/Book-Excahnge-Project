import { ViewKey } from '../types';

interface FooterProps {
  onNavigate: (view: ViewKey) => void;
  onPostBook: () => void;
}

export function Footer({ onNavigate, onPostBook }: FooterProps) {
  return (
    <footer className="mt-20 border-t border-line bg-surface">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-6 px-6 py-10 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <p className="font-display text-lg font-semibold tracking-[-0.02em] text-ink">
            FolioLoop
          </p>
          <p className="text-xs text-ink-muted">
            Student exchange for academic and non-academic books, with delivery tracking
            and scheduled returns.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-6 text-xs font-medium text-ink-muted">
          <button
            type="button"
            onClick={() => onNavigate('explore')}
            className="cursor-pointer hover:text-ink transition-colors whitespace-nowrap"
          >
            Explore
          </button>
          <button
            type="button"
            onClick={() => onNavigate('students')}
            className="cursor-pointer hover:text-ink transition-colors whitespace-nowrap"
          >
            Students
          </button>
          <button
            type="button"
            onClick={() => onNavigate('exchanges')}
            className="cursor-pointer hover:text-ink transition-colors whitespace-nowrap"
          >
            Exchanges
          </button>
          <button
            type="button"
            onClick={() => onNavigate('deliveries')}
            className="cursor-pointer hover:text-ink transition-colors whitespace-nowrap"
          >
            Deliveries
          </button>
          <button
            type="button"
            onClick={() => onNavigate('shelf')}
            className="cursor-pointer hover:text-ink transition-colors whitespace-nowrap"
          >
            My Shelf
          </button>
          <button
            type="button"
            onClick={onPostBook}
            className="cursor-pointer text-forest hover:underline whitespace-nowrap"
          >
            Post a Book
          </button>
        </div>
      </div>
    </footer>
  );
}
