import { useEffect, useRef, useState } from 'react';
import { Bell, CheckCheck, Mail } from 'lucide-react';
import { NotificationRecord } from '../types';
import { formatShortDate, formatTimeShort } from '../utils/storage';

interface NotificationBellProps {
  notifications: NotificationRecord[];
  onMarkAllRead: () => Promise<void>;
}

export function NotificationBell({
  notifications,
  onMarkAllRead,
}: NotificationBellProps) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'alerts' | 'email'>('alerts');
  const [marking, setMarking] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const unreadCount = notifications.filter((n) => !n.read).length;

  useEffect(() => {
    const handleOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    if (open) {
      document.addEventListener('mousedown', handleOutside);
    }
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const handleMarkAll = async () => {
    setMarking(true);
    try {
      await onMarkAllRead();
    } finally {
      setMarking(false);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
        aria-expanded={open}
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface text-ink cursor-pointer transition-colors hover:bg-surface-muted"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-forest px-1 font-mono text-[10px] font-semibold text-white tabular-nums">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-11 z-50 w-[340px] sm:w-[380px] rounded-md border border-line-strong bg-surface shadow-lg">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => setTab('alerts')}
                className={`text-xs font-medium cursor-pointer transition-colors ${
                  tab === 'alerts'
                    ? 'text-ink underline underline-offset-8 decoration-forest decoration-2'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                Alerts ({notifications.length})
              </button>
              <button
                type="button"
                onClick={() => setTab('email')}
                className={`flex items-center gap-1 text-xs font-medium cursor-pointer transition-colors ${
                  tab === 'email'
                    ? 'text-ink underline underline-offset-8 decoration-forest decoration-2'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                <Mail className="h-3.5 w-3.5" />
                Email Log
              </button>
            </div>
            {unreadCount > 0 && tab === 'alerts' && (
              <button
                type="button"
                onClick={handleMarkAll}
                disabled={marking}
                className="flex items-center gap-1 text-[11px] font-medium text-forest cursor-pointer hover:underline disabled:opacity-50"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Mark read
              </button>
            )}
          </div>

          {tab === 'email' && (
            <div className="border-b border-line bg-surface-muted px-4 py-2 text-[11px] text-ink-muted">
              Simulated in-app email preview — no external SMTP server is configured in this environment.
            </div>
          )}

          <div className="max-h-[340px] overflow-y-auto divide-y divide-line">
            {notifications.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-ink-subtle">
                No notifications yet. Order updates, OTP codes, and due reminders will appear here.
              </div>
            ) : tab === 'alerts' ? (
              notifications.slice(0, 25).map((n) => (
                <div
                  key={n.id}
                  className={`px-4 py-3 ${n.read ? 'bg-surface' : 'bg-forest-soft/50'}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-semibold text-ink">{n.title}</p>
                    {!n.read && (
                      <span className="shrink-0 font-mono text-[10px] font-medium text-forest">
                        NEW
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-ink-muted leading-relaxed">{n.body}</p>
                  <p className="mt-1.5 font-mono text-[10px] text-ink-subtle">
                    {formatShortDate(n.createdAt)} · {formatTimeShort(n.createdAt)}
                  </p>
                </div>
              ))
            ) : (
              notifications.slice(0, 25).map((n) => (
                <div key={n.id} className="px-4 py-3 bg-surface">
                  <p className="font-mono text-[10px] text-ink-subtle truncate">
                    To: {n.recipientEmail}
                  </p>
                  <p className="mt-0.5 text-xs font-semibold text-ink">
                    {n.emailSubject}
                  </p>
                  <p className="mt-1 text-xs text-ink-muted leading-relaxed">{n.body}</p>
                  <p className="mt-1 font-mono text-[10px] text-ink-subtle">
                    Logged {formatShortDate(n.createdAt)} · {formatTimeShort(n.createdAt)}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
