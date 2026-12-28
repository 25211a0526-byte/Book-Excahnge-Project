import { ViewKey } from '../types';

interface FooterProps {
  onNavigate: (view: ViewKey) => void;
  onPostBook: () => void;
  onOpenAdminLogin: () => void;
}

export function Footer({ onNavigate, onPostBook, onOpenAdminLogin }: FooterProps) {
  return (
    <footer className="mt-auto border-t border-line bg-ink text-[#E6E8EA]">
      <div className="mx-auto flex max-w-[1600px] flex-col gap-10 px-6 pt-14 pb-12 sm:flex-row sm:items-start sm:justify-between lg:px-10">
        <div className="space-y-2">
          <h4 className="font-display text-[1.8rem] leading-none font-bold text-white">
            FolioLoop
          </h4>
          <p className="max-w-[420px] text-xs leading-[1.6] text-[#98A1AA]">
            Student book exchange for academic textbooks and everyday reads, with
            coordinated campus handovers and scheduled returns.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-6 text-xs text-[#C0C7CE]">
          <button
            type="button"
            onClick={() => onNavigate('explore')}
            className="cursor-pointer hover:text-white transition-colors whitespace-nowrap"
          >
            Explore
          </button>
          <button
            type="button"
            onClick={() => onNavigate('students')}
            className="cursor-pointer hover:text-white transition-colors whitespace-nowrap"
          >
            Students
          </button>
          <button
            type="button"
            onClick={() => onNavigate('exchanges')}
            className="cursor-pointer hover:text-white transition-colors whitespace-nowrap"
          >
            Exchanges
          </button>
          <button
            type="button"
            onClick={() => onNavigate('deliveries')}
            className="cursor-pointer hover:text-white transition-colors whitespace-nowrap"
          >
            Deliveries
          </button>
          <button
            type="button"
            onClick={() => onNavigate('policy')}
            className="cursor-pointer hover:text-white transition-colors whitespace-nowrap"
          >
            Return Policy
          </button>
          <button
            type="button"
            onClick={() => onNavigate('shelf')}
            className="cursor-pointer hover:text-white transition-colors whitespace-nowrap"
          >
            My Shelf
          </button>
          <button
            type="button"
            onClick={onOpenAdminLogin}
            className="cursor-pointer hover:text-white transition-colors whitespace-nowrap"
          >
            Admin login
          </button>
          <button
            type="button"
            onClick={onPostBook}
            className="cursor-pointer font-semibold text-cobalt-light hover:text-white transition-colors whitespace-nowrap"
          >
            Post a Book
          </button>
        </div>
      </div>
    </footer>
  );
}
