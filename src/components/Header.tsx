import { useState } from 'react';
import { Menu, ShoppingBag, X } from 'lucide-react';
import { NotificationRecord, UserProfile, ViewKey } from '../types';
import { NotificationBell } from './NotificationBell';

interface HeaderProps {
  activeView: ViewKey;
  currentUser: UserProfile | null;
  onNavigate: (view: ViewKey) => void;
  onPrimaryAction: () => void;
  onOpenCart: () => void;
  notifications: NotificationRecord[];
  onMarkNotificationsRead: () => Promise<void>;
  pendingRequestsCount: number;
  activeDeliveriesCount: number;
  pendingConnectionsCount: number;
}

export function Header({
  activeView,
  currentUser,
  onNavigate,
  onPrimaryAction,
  onOpenCart,
  notifications,
  onMarkNotificationsRead,
  pendingRequestsCount,
  activeDeliveriesCount,
  pendingConnectionsCount,
}: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const isAdmin = currentUser?.role === 'admin';
  const cartCount = currentUser?.cart?.length ?? 0;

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
    <header className="sticky top-0 z-40 border-b border-line bg-paper/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-6 px-6 py-4">
        {/* Zone 1: Single wordmark element */}
        <button
          type="button"
          onClick={() => handleNav('explore')}
          className="font-display text-xl font-semibold tracking-[-0.02em] text-ink whitespace-nowrap shrink-0 cursor-pointer hover:text-forest transition-colors"
        >
          FolioLoop
        </button>

        {/* Zone 2: Concise single-line text links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-5 lg:gap-6"
        >
          {links.map((link) => {
            const isActive = activeView === link.key;
            return (
              <button
                key={link.key}
                type="button"
                onClick={() => handleNav(link.key)}
                className={`relative py-1 text-sm whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  isActive
                    ? 'font-semibold text-ink'
                    : 'font-medium text-ink-muted hover:text-ink'
                }`}
              >
                {link.label}
                {link.count !== undefined && (
                  <span className="ml-1 font-mono text-xs tabular-nums text-forest">
                    ({link.count})
                  </span>
                )}
                {isActive && (
                  <span
                    className="absolute inset-x-0 -bottom-[17px] h-[2px] bg-forest"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Cart, Notification Bell & Primary Action */}
        <div className="flex items-center gap-2 shrink-0">
          {currentUser && (
            <>
              <button
                type="button"
                onClick={onOpenCart}
                aria-label={`Borrowing cart${cartCount > 0 ? `, ${cartCount} items` : ''}`}
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-md border border-line bg-surface text-ink cursor-pointer transition-colors hover:bg-surface-muted"
              >
                <ShoppingBag className="h-4 w-4" />
                {cartCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-sm bg-forest px-1 font-mono text-[10px] font-medium text-white tabular-nums">
                    {cartCount > 9 ? '9+' : cartCount}
                  </span>
                )}
              </button>
              <NotificationBell
                notifications={notifications}
                onMarkAllRead={onMarkNotificationsRead}
              />
            </>
          )}
          <button
            type="button"
            onClick={onPrimaryAction}
            className="rounded-md bg-forest px-4 py-2 text-sm font-medium text-white whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 hover:bg-forest-hover"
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
