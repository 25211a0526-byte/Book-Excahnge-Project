import { useMemo, useState } from 'react';
import { ArrowRightLeft, ArrowUpRight } from 'lucide-react';
import { Book, ExchangeRequest, UserProfile } from '../types';
import {
  DELIVERY_METHOD_LABELS,
  formatInr,
  formatShortDate,
} from '../utils/storage';
import { BookCover } from './BookCover';

interface ExchangesViewProps {
  currentUser: UserProfile | null;
  requests: ExchangeRequest[];
  books: Book[];
  onRequireAuth: (message: string) => void;
  onAcceptRequest: (requestId: string) => void;
  onDeclineRequest: (requestId: string) => void;
  onCancelRequest: (requestId: string) => void;
  onOpenDeliveries: (orderId?: string) => void;
  onBrowseBooks: () => void;
}

type TabKey = 'incoming' | 'outgoing' | 'history';

export function ExchangesView({
  currentUser,
  requests,
  books,
  onRequireAuth,
  onAcceptRequest,
  onDeclineRequest,
  onCancelRequest,
  onOpenDeliveries,
  onBrowseBooks,
}: ExchangesViewProps) {
  const [tab, setTab] = useState<TabKey>('outgoing');

  const bookMap = useMemo(() => {
    const map = new Map<string, Book>();
    books.forEach((b) => map.set(b.id, b));
    return map;
  }, [books]);

  const incomingPending = requests.filter(
    (r) => r.direction === 'incoming' && r.status === 'pending'
  );
  const outgoingPending = requests.filter(
    (r) => r.direction === 'outgoing' && r.status === 'pending'
  );
  const historyItems = requests.filter((r) => r.status !== 'pending');

  const items =
    tab === 'incoming'
      ? incomingPending
      : tab === 'outgoing'
      ? outgoingPending
      : historyItems;

  return (
    <div className="mx-auto max-w-[1200px] px-6 py-10 lg:py-12">
      <div className="flex flex-col gap-5 border-b border-line pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-display text-3xl font-normal tracking-[-0.02em] text-ink">
            Exchanges &amp; Requests
          </h1>
          <p className="mt-1.5 text-sm text-ink-muted">
            Review incoming requests to give books, track your requests to take books, and
            dispatch deliveries at ₹5 per 10 km.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Exchange request views"
          className="inline-flex items-center gap-1 rounded-lg bg-surface-muted p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'incoming'}
            onClick={() => setTab('incoming')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
              tab === 'incoming'
                ? 'bg-surface text-ink shadow-xs'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            Incoming{' '}
            <span className="ml-1 font-mono tabular-nums text-ink-subtle">
              {incomingPending.length}
            </span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'outgoing'}
            onClick={() => setTab('outgoing')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
              tab === 'outgoing'
                ? 'bg-surface text-ink shadow-xs'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            Outgoing{' '}
            <span className="ml-1 font-mono tabular-nums text-ink-subtle">
              {outgoingPending.length}
            </span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'history'}
            onClick={() => setTab('history')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
              tab === 'history'
                ? 'bg-surface text-ink shadow-xs'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            Resolved{' '}
            <span className="ml-1 font-mono tabular-nums text-ink-subtle">
              {historyItems.length}
            </span>
          </button>
        </div>
      </div>

      {!currentUser ? (
        <div className="my-12 rounded-lg border border-line bg-surface px-6 py-16 text-center">
          <h2 className="font-display text-xl text-ink">
            Sign in to view your exchanges
          </h2>
          <p className="mt-2 text-sm text-ink-muted">
            Create a student account to take or give books and coordinate deliveries.
          </p>
          <button
            type="button"
            onClick={() => onRequireAuth('Sign in to manage book exchanges.')}
            className="mt-6 rounded-md bg-forest px-4 py-2 text-sm font-medium text-white cursor-pointer hover:bg-forest-hover"
          >
            Sign in
          </button>
        </div>
      ) : items.length === 0 ? (
        <div className="my-12 rounded-lg border border-line bg-surface px-6 py-16 text-center">
          <h2 className="font-display text-xl text-ink">
            {tab === 'incoming'
              ? 'No pending incoming requests'
              : tab === 'outgoing'
              ? 'No pending outgoing requests'
              : 'No resolved requests yet'}
          </h2>
          <p className="mt-2 text-sm text-ink-muted">
            {tab === 'outgoing'
              ? 'Browse academic and non-academic books to request a free swap or loan.'
              : 'When students respond to your listings or requests, they appear here.'}
          </p>
          {tab === 'outgoing' && (
            <button
              type="button"
              onClick={onBrowseBooks}
              className="mt-6 rounded-md bg-forest px-4 py-2 text-sm font-medium text-white cursor-pointer hover:bg-forest-hover"
            >
              Explore available books
            </button>
          )}
        </div>
      ) : (
        <div className="mt-8 space-y-5">
          {items.map((req) => {
            const book = bookMap.get(req.bookId);
            const offeredBook = req.offeredBookId
              ? bookMap.get(req.offeredBookId)
              : undefined;

            const statusLabel =
              req.status === 'pending'
                ? 'Awaiting response'
                : req.status === 'accepted'
                ? 'Accepted · Delivery created'
                : req.status === 'declined'
                ? 'Declined'
                : 'Cancelled';

            const statusColor =
              req.status === 'accepted'
                ? 'text-forest'
                : req.status === 'pending'
                ? 'text-amber-ink'
                : 'text-ink-muted';

            return (
              <article
                key={req.id}
                className="rounded-lg border border-line bg-surface p-6"
              >
                <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
                  <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
                    <div className="flex shrink-0 items-center gap-2.5">
                      <div className="w-[72px] overflow-hidden rounded-sm border border-line">
                        <BookCover
                          title={req.bookTitle}
                          author={book?.author ?? 'Author'}
                          coverImage={book?.coverImage}
                          clothTheme={book?.clothTheme ?? 'forest'}
                          compact
                        />
                      </div>
                      {req.type === 'exchange' && req.offeredBookTitle && (
                        <>
                          <ArrowRightLeft
                            className="h-4 w-4 text-ink-subtle"
                            aria-hidden="true"
                          />
                          <div className="w-[72px] overflow-hidden rounded-sm border border-line">
                            <BookCover
                              title={req.offeredBookTitle}
                              author={offeredBook?.author ?? 'Author'}
                              coverImage={offeredBook?.coverImage}
                              clothTheme={offeredBook?.clothTheme ?? 'slate'}
                              compact
                            />
                          </div>
                        </>
                      )}
                    </div>

                    <div className="min-w-0 space-y-2">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted">
                        <span className="font-medium text-ink">
                          {req.direction === 'incoming'
                            ? `From ${req.counterpartyName}`
                            : `To ${req.counterpartyName}`}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{req.counterpartyNeighborhood}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {formatShortDate(req.createdAt)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className={`font-medium ${statusColor}`}>
                          {statusLabel}
                        </span>
                      </div>

                      <h2 className="font-display text-xl font-normal text-ink">
                        {req.bookTitle}
                      </h2>

                      {req.type === 'exchange' && req.offeredBookTitle ? (
                        <p className="text-sm text-ink-muted">
                          1-for-1 swap paired with{' '}
                          <span className="font-medium text-ink">
                            {req.offeredBookTitle}
                          </span>
                        </p>
                      ) : (
                        <p className="text-sm text-ink-muted">
                          Free borrow &amp; return ({req.returnDays} days)
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-subtle">
                        <span>{DELIVERY_METHOD_LABELS[req.deliveryMethod]}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums text-ink">
                          {req.distanceKm.toFixed(1)} km · {formatInr(req.deliveryFeeInr)}{' '}
                          delivery
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{req.deliveryAddress}</span>
                      </div>

                      {req.note && (
                        <p className="pt-1 text-sm italic text-ink-muted">
                          “{req.note}”
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2.5 lg:flex-col lg:items-end">
                    {req.status === 'pending' && req.direction === 'incoming' && (
                      <>
                        <button
                          type="button"
                          onClick={() => onAcceptRequest(req.id)}
                          className="rounded-md bg-forest px-4 py-2 text-xs font-medium text-white cursor-pointer hover:bg-forest-hover whitespace-nowrap"
                        >
                          Accept &amp; dispatch
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeclineRequest(req.id)}
                          className="rounded-md border border-line-strong px-4 py-2 text-xs font-medium text-ink cursor-pointer hover:bg-surface-muted whitespace-nowrap"
                        >
                          Decline
                        </button>
                      </>
                    )}

                    {req.status === 'pending' && req.direction === 'outgoing' && (
                      <button
                        type="button"
                        onClick={() => onCancelRequest(req.id)}
                        className="rounded-md border border-line-strong px-4 py-2 text-xs font-medium text-ink cursor-pointer hover:bg-surface-muted whitespace-nowrap"
                      >
                        Cancel request
                      </button>
                    )}

                    {req.status === 'accepted' && (
                      <button
                        type="button"
                        onClick={() => onOpenDeliveries(req.linkedOrderId)}
                        className="inline-flex items-center gap-1.5 rounded-md border border-forest bg-forest-soft px-4 py-2 text-xs font-medium text-forest cursor-pointer hover:bg-forest hover:text-white transition-colors whitespace-nowrap"
                      >
                        Track location &amp; return
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
