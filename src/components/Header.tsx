import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { NotificationRecord, UserProfile, ViewKey } from '../types';
import { NotificationBell } from './NotificationBell';

interface HeaderProps {
  activeView: ViewKey;
  currentUser: UserProfile | null;
  notifications: NotificationRecord[];
  onMarkNotificationsRead: () => Promise<void>;
  onNavigate: (view: ViewKey) => void;
  onPrimaryAction: () => void;
  pendingRequestsCount: number;
  activeDeliveriesCount: number;
  pendingConnectionsCount: number;
}

export function Header({
  activeView,
  currentUser,
  notifications,
  onMarkNotificationsRead,
  onNavigate,
  onPrimaryAction,
  pendingRequestsCount,
  activeDeliveriesCount,
  pendingConnectionsCount,
}: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const isAdmin = currentUser?.role === 'admin';

  const links: { key: ViewKey; label: string; count?: number }[] = [
    { key: 'explore', label: 'Explore' },
    {
      key: 'students',
      label: 'Students',
      count: pendingConnectionsCount > 0 ? pendingConnectionsCount : undefined,
    },
    {
      key: 'exchanges',
      label: 'Exchanges',
      count: pendingRequestsCount > 0 ? pendingRequestsCount : undefined,
    },
    {
      key: 'deliveries',
      label: 'Deliveries',
      count: activeDeliveriesCount > 0 ? activeDeliveriesCount : undefined,
    },
    { key: 'shelf', label: 'My Shelf' },
    ...(isAdmin ? [{ key: 'admin' as ViewKey, label: 'Admin' }] : []),
  ];

  const handleNav = (key: ViewKey) => {
    onNavigate(key);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper/94 backdrop-blur-md">
      <div className="mx-auto flex h-[72px] max-w-[1600px] items-center justify-between gap-6 px-6 lg:px-10">
        {/* Zone 1: Archival serif wordmark + syndicate tag */}
        <button
          type="button"
          onClick={() => handleNav('explore')}
          className="inline-flex items-baseline gap-3 whitespace-nowrap shrink-0 cursor-pointer transition-opacity hover:opacity-85"
        >
          <span className="inline-flex items-baseline font-display text-[2rem] leading-none font-bold tracking-[-0.02em] text-ink">
            FolioLoop
            <span
              className="ml-1 inline-block h-2 w-2 rounded-full bg-forest"
              aria-hidden="true"
            />
          </span>
          <span className="hidden sm:inline-block border-l border-line pl-3 font-mono text-[10px] uppercase tracking-[0.12em] text-ink-subtle">
            Academic Syndicate
          </span>
        </button>

        {/* Zone 2: Concise single-line text links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 lg:gap-8"
        >
          {links.map((link) => {
            const isActive = activeView === link.key;
            return (
              <button
                key={link.key}
                type="button"
                onClick={() => handleNav(link.key)}
                className={`relative py-1.5 text-[13px] font-semibold tracking-[-0.01em] whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  isActive
                    ? 'text-ink'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {link.label}
                {link.count !== undefined && (
                  <span className="ml-1 font-mono text-[11px] tabular-nums text-forest">
                    ({link.count})
                  </span>
                )}
                {isActive && (
                  <span
                    className="absolute inset-x-0 -bottom-[2px] h-[1.5px] bg-forest"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Notification bell (signed-in only) + pill CTA */}
        <div className="flex items-center gap-3 shrink-0">
          {currentUser && (
            <NotificationBell
              notifications={notifications}
              onMarkAllRead={onMarkNotificationsRead}
            />
          )}
          <button
            type="button"
            onClick={onPrimaryAction}
            className="rounded-full border border-ink bg-ink px-5 py-2 text-xs font-semibold tracking-[0.02em] text-white whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 hover:border-forest hover:bg-forest"
          >
            {currentUser ? 'Post a Book' : 'Sign In'}
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
            className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-line text-ink md:hidden cursor-pointer hover:bg-surface-muted"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav
          aria-label="Mobile navigation"
          className="border-t border-line bg-surface px-6 py-3 md:hidden"
        >
          <div className="flex flex-col divide-y divide-line">
            {links.map((link) => {
              const isActive = activeView === link.key;
              return (
                <button
                  key={link.key}
                  type="button"
                  onClick={() => handleNav(link.key)}
                  className={`flex min-h-[44px] items-center justify-between py-2.5 text-left text-sm ${
                    isActive ? 'font-semibold text-forest' : 'text-ink-muted'
                  }`}
                >
                  <span>{link.label}</span>
                  {link.count !== undefined && (
                    <span className="font-mono text-xs tabular-nums text-forest">
                      {link.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </header>
  );
}
