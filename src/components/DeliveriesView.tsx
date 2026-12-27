import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Check, FileText, RotateCcw, ShieldCheck, Star, X } from 'lucide-react';
import {
  Book,
  BookCondition,
  DeliveryMethod,
  DeliveryOrder,
  DeliveryStage,
  FineRecord,
  PlatformSettings,
  UserProfile,
} from '../types';
import {
  BOOK_CONDITIONS,
  DELIVERY_METHOD_LABELS,
  DELIVERY_STAGE_LABELS,
  DELIVERY_STAGE_ORDER,
  formatInr,
  formatMonthDay,
  formatShortDate,
  getDueStatus,
  toDateInputValue,
} from '../utils/storage';
import { BookCover } from './BookCover';
import { LocationTracker } from './LocationTracker';

interface DeliveriesViewProps {
  currentUser: UserProfile | null;
  orders: DeliveryOrder[];
  books: Book[];
  fines: FineRecord[];
  settings: PlatformSettings;
  highlightedOrderId?: string | null;
  onRequireAuth: (message: string) => void;
  onAdvanceStage: (
    orderId: string,
    nextStage: DeliveryStage,
    note: string,
    otp?: string
  ) => Promise<void> | void;
  onUpdateLocation: (
    orderId: string,
    payload: { progress?: number; lat?: number; lng?: number; label?: string }
  ) => Promise<void>;
  onScheduleReturn: (
    orderId: string,
    payload: {
      returnMethod: DeliveryMethod;
      returnPickupDate: string;
      note: string;
    }
  ) => void;
  onVerifyReturn: (
    orderId: string,
    payload: {
      condition: BookCondition;
      note: string;
      otp?: string;
      rating?: number;
      review?: string;
    }
  ) => Promise<void> | void;
  onExtendDueDate: (orderId: string) => void;
  onMarkFinePaid: (fineId: string, paymentRef: string) => Promise<void>;
  onBrowseBooks: () => void;
}

type FilterKey = 'active' | 'awaiting_return' | 'returned' | 'fines';

export function DeliveriesView({
  currentUser,
  orders,
  books,
  fines,
  settings,
  highlightedOrderId,
  onRequireAuth,
  onAdvanceStage,
  onUpdateLocation,
  onScheduleReturn,
  onVerifyReturn,
  onExtendDueDate,
  onMarkFinePaid,
  onBrowseBooks,
}: DeliveriesViewProps) {
  const [filter, setFilter] = useState<FilterKey>('active');
  const [fineRefDrafts, setFineRefDrafts] = useState<Record<string, string>>({});
  const [fineBusyId, setFineBusyId] = useState<string | null>(null);
  const [fineError, setFineError] = useState('');
  const [returnModalOrder, setReturnModalOrder] = useState<DeliveryOrder | null>(null);
  const [verifyModalOrder, setVerifyModalOrder] = useState<DeliveryOrder | null>(null);
  const [slipOrder, setSlipOrder] = useState<DeliveryOrder | null>(null);

  const [returnMethod, setReturnMethod] = useState<DeliveryMethod>('courier');
  const [returnDate, setReturnDate] = useState('');
  const [returnNote, setReturnNote] = useState('');

  const [verifyCondition, setVerifyCondition] = useState<BookCondition>('Very Good');
  const [verifyNote, setVerifyNote] = useState('');
  const [verifyOtp, setVerifyOtp] = useState('');
  const [verifyRating, setVerifyRating] = useState<number>(5);
  const [verifyReview, setVerifyReview] = useState('');
  const [verifyError, setVerifyError] = useState('');
  const [handoverOtpByOrder, setHandoverOtpByOrder] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!highlightedOrderId) return;
    const match = orders.find((o) => o.id === highlightedOrderId);
    if (!match) return;
    if (match.stage === 'returned') setFilter('returned');
    else if (
      match.stage === 'delivered' ||
      match.stage === 'return_scheduled' ||
      match.stage === 'return_transit'
    ) {
      setFilter('awaiting_return');
    } else {
      setFilter('active');
    }
  }, [highlightedOrderId, orders]);

  const bookMap = useMemo(() => {
    const map = new Map<string, Book>();
    books.forEach((b) => map.set(b.id, b));
    return map;
  }, [books]);

  const activeOrders = orders.filter(
    (o) => o.stage !== 'returned' && o.stage !== 'cancelled'
  );
  const awaitingReturnOrders = orders.filter(
    (o) =>
      o.stage === 'delivered' ||
      o.stage === 'return_scheduled' ||
      o.stage === 'return_transit'
  );
  const returnedOrders = orders.filter(
    (o) => o.stage === 'returned' || o.stage === 'cancelled'
  );
  const openFinesCount = fines.filter((f) => f.paymentStatus === 'pending').length;

  const filteredOrders =
    filter === 'active'
      ? activeOrders
      : filter === 'awaiting_return'
      ? awaitingReturnOrders
      : returnedOrders;

  const openScheduleReturn = (order: DeliveryOrder) => {
    setReturnModalOrder(order);
    setReturnMethod(order.deliveryMethod);
    setReturnDate(toDateInputValue(order.dueDate));
    setReturnNote('Wrapped in protective sleeve, ready for return pickup.');
  };

  const openVerifyReturn = (order: DeliveryOrder) => {
    const b = bookMap.get(order.bookId);
    setVerifyModalOrder(order);
    setVerifyCondition(b?.condition ?? 'Very Good');
    setVerifyNote('Returned cleanly with no new wear.');
    setVerifyOtp('');
    setVerifyRating(5);
    setVerifyReview('');
    setVerifyError('');
  };

  const handleScheduleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!returnModalOrder || !returnDate) return;
    onScheduleReturn(returnModalOrder.id, {
      returnMethod,
      returnPickupDate: new Date(`${returnDate}T12:00:00`).toISOString(),
      note: returnNote.trim() || 'Return pickup scheduled.',
    });
    setReturnModalOrder(null);
  };

  const handleVerifySubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!verifyModalOrder) return;
    setVerifyError('');
    try {
      await onVerifyReturn(verifyModalOrder.id, {
        condition: verifyCondition,
        note: verifyNote.trim() || 'Copy checked and restored to catalog.',
        otp: verifyOtp.trim() || undefined,
        rating: verifyRating,
        review: verifyReview.trim() || undefined,
      });
      setVerifyModalOrder(null);
    } catch (err) {
      setVerifyError(err instanceof Error ? err.message : 'Unable to verify return.');
    }
  };

  return (
    <div className="mx-auto max-w-[1200px] px-6 py-10 lg:py-12">
      <div className="flex flex-col gap-5 border-b border-line pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-display text-3xl font-normal tracking-[-0.02em] text-ink">
            Deliveries, Location Tracing &amp; Returns
          </h1>
          <p className="mt-1.5 text-sm text-ink-muted">
            Policy: due {settings.defaultBorrowDays} days after delivery · Late fine ₹{settings.fineRatePerDay}/day · Delivery ₹5/10 km.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Filter deliveries"
          className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-surface-muted p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'active'}
            onClick={() => setFilter('active')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
              filter === 'active'
                ? 'bg-surface text-ink shadow-xs'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            In Progress{' '}
            <span className="ml-1 font-mono tabular-nums text-ink-subtle">
              {activeOrders.length}
            </span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'awaiting_return'}
            onClick={() => setFilter('awaiting_return')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
              filter === 'awaiting_return'
                ? 'bg-surface text-ink shadow-xs'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            Return Stage{' '}
            <span className="ml-1 font-mono tabular-nums text-ink-subtle">
              {awaitingReturnOrders.length}
            </span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'returned'}
            onClick={() => setFilter('returned')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
              filter === 'returned'
                ? 'bg-surface text-ink shadow-xs'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            Returned{' '}
            <span className="ml-1 font-mono tabular-nums text-ink-subtle">
              {returnedOrders.length}
            </span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'fines'}
            onClick={() => setFilter('fines')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
              filter === 'fines'
                ? 'bg-surface text-ink shadow-xs'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            Fines{' '}
            <span className={`ml-1 font-mono tabular-nums ${openFinesCount > 0 ? 'text-crimson font-semibold' : 'text-ink-subtle'}`}>
              {fines.length}
            </span>
          </button>
        </div>
      </div>

      {!currentUser ? (
        <div className="my-12 rounded-lg border border-line bg-surface px-6 py-16 text-center">
          <h2 className="font-display text-xl text-ink">
            Sign in to trace deliveries and returns
          </h2>
          <p className="mt-2 text-sm text-ink-muted">
            Follow live location pins, check your ₹5/10 km delivery receipts, and schedule
            return pickups.
          </p>
          <button
            type="button"
            onClick={() => onRequireAuth('Sign in to access delivery location tracing.')}
            className="mt-6 rounded-md bg-forest px-4 py-2 text-sm font-medium text-white cursor-pointer hover:bg-forest-hover"
          >
            Sign in
          </button>
        </div>
      ) : filter === 'fines' ? (
        <div className="mt-8 space-y-4">
          <div className="rounded-md border border-line bg-surface-muted px-4 py-3 text-xs text-ink-muted">
            Late fines accrue automatically at <strong className="text-ink">₹{settings.fineRatePerDay} per late day</strong> beyond the {settings.defaultBorrowDays}-day window (measured from delivery date). Submit your UPI/receipt reference below for admin verification.
          </div>
          {fineError && (
            <p className="text-xs font-medium text-crimson" role="alert">
              {fineError}
            </p>
          )}
          {fines.length === 0 ? (
            <div className="rounded-lg border border-line bg-surface px-6 py-14 text-center">
              <p className="font-display text-xl text-ink">No late fines</p>
              <p className="mt-1.5 text-xs text-ink-muted">
                All your borrowed books are on time or settled cleanly.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-line rounded-lg border border-line bg-surface">
              {fines.map((fine) => (
                <div
                  key={fine.id}
                  className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="font-mono text-[11px] text-ink-subtle">
                      {fine.trackingCode} · Due {formatShortDate(fine.dueDate)}
                    </p>
                    <p className="mt-0.5 text-sm font-semibold text-ink">
                      {fine.bookTitle}
                    </p>
                    <p className="mt-1 text-xs text-ink-muted">
                      <span className="font-mono text-crimson">
                        {fine.lateDays} late day(s) × ₹{fine.ratePerDay}
                      </span>{' '}
                      ={' '}
                      <strong className="font-mono text-ink">
                        {formatInr(fine.amountInr)}
                      </strong>
                    </p>
                    {fine.paymentRef && (
                      <p className="mt-0.5 font-mono text-[11px] text-ink-subtle">
                        Payment ref: {fine.paymentRef}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`font-mono text-[11px] uppercase font-medium ${
                        fine.paymentStatus === 'verified' || fine.paymentStatus === 'waived'
                          ? 'text-forest'
                          : fine.paymentStatus === 'marked_paid'
                          ? 'text-amber-ink'
                          : 'text-crimson'
                      }`}
                    >
                      {fine.paymentStatus.replace('_', ' ')}
                    </span>
                    {fine.paymentStatus === 'pending' && (
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={fineRefDrafts[fine.id] ?? ''}
                          onChange={(e) =>
                            setFineRefDrafts((prev) => ({
                              ...prev,
                              [fine.id]: e.target.value,
                            }))
                          }
                          placeholder="UPI / receipt ref"
                          className="h-9 w-40 rounded-md border border-line-strong bg-surface px-2.5 text-xs text-ink focus:border-forest focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={fineBusyId === fine.id}
                          onClick={async () => {
                            const ref = (fineRefDrafts[fine.id] ?? '').trim();
                            if (ref.length < 4) {
                              setFineError('Enter at least 4 characters for your payment reference.');
                              return;
                            }
                            setFineError('');
                            setFineBusyId(fine.id);
                            try {
                              await onMarkFinePaid(fine.id, ref);
                            } catch (err) {
                              setFineError(
                                err instanceof Error ? err.message : 'Failed to submit payment ref.'
                              );
                            } finally {
                              setFineBusyId(null);
                            }
                          }}
                          className="rounded-md bg-forest px-3 py-2 text-xs font-medium text-white cursor-pointer hover:bg-forest-hover disabled:opacity-60"
                        >
                          Mark Paid
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="my-12 rounded-lg border border-line bg-surface px-6 py-16 text-center">
          <h2 className="font-display text-xl text-ink">
            No deliveries in this view
          </h2>
          <p className="mt-2 text-sm text-ink-muted">
            Take any available academic or non-academic book to start tracking its route,
            delivery cost, and return schedule.
          </p>
          <button
            type="button"
            onClick={onBrowseBooks}
            className="mt-6 rounded-md bg-forest px-4 py-2 text-sm font-medium text-white cursor-pointer hover:bg-forest-hover"
          >
            Browse books
          </button>
        </div>
      ) : (
        <div className="mt-8 space-y-6">
          {filteredOrders.map((order) => {
            const book = bookMap.get(order.bookId);
            const stageIndex = DELIVERY_STAGE_ORDER.indexOf(order.stage);
            const due = getDueStatus(order.dueDate, order.stage);
            const dueColor =
              due.tone === 'danger'
                ? 'text-crimson'
                : due.tone === 'warn'
                ? 'text-amber-ink'
                : due.tone === 'good'
                ? 'text-forest'
                : 'text-ink-muted';

            const isHighlighted = highlightedOrderId === order.id;

            return (
              <article
                key={order.id}
                className={`rounded-lg border bg-surface p-6 ${
                  isHighlighted ? 'border-forest' : 'border-line'
                }`}
              >
                <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
                  <div className="flex items-start gap-4">
                    <div className="w-[64px] shrink-0 overflow-hidden rounded-sm border border-line">
                      <BookCover
                        title={order.bookTitle}
                        author={order.bookAuthor}
                        coverImage={book?.coverImage}
                        clothTheme={book?.clothTheme ?? 'forest'}
                        compact
                      />
                    </div>
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted">
                        <span className="font-mono font-medium tabular-nums text-ink">
                          {order.trackingCode}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {order.role === 'lending'
                            ? `Giving to ${order.counterpartyName}`
                            : `Taking from ${order.counterpartyName}`}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{DELIVERY_METHOD_LABELS[order.deliveryMethod]}</span>
                      </div>

                      <h2 className="font-display text-xl font-normal text-ink">
                        {order.bookTitle}
                      </h2>
                      <p className="text-xs text-ink-muted">
                        {order.bookAuthor}
                        <span className="mx-1.5" aria-hidden="true">
                          ·
                        </span>
                        <span className="font-mono tabular-nums text-ink">
                          ₹0 book + {formatInr(order.deliveryFeeInr)} delivery (
                          {order.distanceKm.toFixed(1)} km)
                        </span>
                      </p>
                      <p className="text-xs text-ink-subtle">{order.deliveryAddress}</p>
                    </div>
                  </div>

                  <div className="flex flex-row items-baseline justify-between gap-4 border-t border-line pt-4 lg:flex-col lg:items-end lg:border-t-0 lg:pt-0">
                    <div className="lg:text-right">
                      <p className={`text-xs font-semibold ${dueColor}`}>
                        {due.label}
                      </p>
                      <p className="mt-0.5 font-mono text-xs tabular-nums text-ink-muted">
                        {order.stage === 'cancelled'
                          ? 'Order cancelled'
                          : order.stage === 'returned'
                          ? `Returned ${formatShortDate(order.returnedDate)}`
                          : order.stage === 'packed' || order.stage === 'outbound_transit'
                          ? `Due ${settings.defaultBorrowDays}d after delivery`
                          : `Due by ${formatShortDate(order.dueDate)}`}
                      </p>
                      {order.lateDays > 0 && order.stage !== 'returned' && order.stage !== 'cancelled' && (
                        <p className="mt-0.5 font-mono text-[11px] font-semibold text-crimson">
                          Est. late fine: {formatInr(order.fineAmountInr)}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setSlipOrder(order)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-ink cursor-pointer whitespace-nowrap"
                    >
                      <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                      Dispatch &amp; fee slip
                    </button>
                  </div>
                </div>

                {/* Live Route & GPS Location Tracing Panel */}
                <LocationTracker
                  order={order}
                  onUpdateLocation={onUpdateLocation}
                />

                {/* 6-Step Progress Bar */}
                <div className="mt-6 overflow-x-auto pb-1">
                  <ol className="grid min-w-[600px] grid-cols-6 gap-2">
                    {DELIVERY_STAGE_ORDER.map((stageKey, idx) => {
                      const done = idx < stageIndex;
                      const current = idx === stageIndex;
                      return (
                        <li key={stageKey} className="space-y-2">
                          <div className="flex items-center gap-2">
                            <span
                              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-mono tabular-nums ${
                                done
                                  ? 'bg-forest text-white'
                                  : current
                                  ? 'border-2 border-forest bg-surface text-forest font-semibold'
                                  : 'border border-line-strong bg-paper text-ink-subtle'
                              }`}
                            >
                              {done ? <Check className="h-3 w-3" /> : idx + 1}
                            </span>
                            <span
                              className={`h-px flex-1 ${
                                idx < DELIVERY_STAGE_ORDER.length - 1
                                  ? done
                                    ? 'bg-forest'
                                    : 'bg-line'
                                  : 'bg-transparent'
                              }`}
                              aria-hidden="true"
                            />
                          </div>
                          <p
                            className={`pr-2 text-[11px] leading-snug ${
                              current
                                ? 'font-semibold text-ink'
                                : done
                                ? 'text-ink-muted'
                                : 'text-ink-subtle'
                            }`}
                          >
                            {DELIVERY_STAGE_LABELS[stageKey]}
                          </p>
                        </li>
                      );
                    })}
                  </ol>
                </div>

                {/* Safe Handover / Return OTP Bar */}
                {order.stage !== 'returned' && order.stage !== 'cancelled' && (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-line bg-paper px-4 py-2.5 text-xs">
                    <span className="inline-flex items-center gap-1.5 text-ink-muted">
                      <ShieldCheck className="h-3.5 w-3.5 text-forest" aria-hidden="true" />
                      {order.stage === 'packed' || order.stage === 'outbound_transit'
                        ? 'Handover OTP (share on receipt):'
                        : 'Return OTP (share when returning):'}
                    </span>
                    <span className="font-mono text-sm font-semibold tracking-[0.2em] tabular-nums text-ink">
                      {order.stage === 'packed' || order.stage === 'outbound_transit'
                        ? order.handoverOtp
                        : order.returnOtp}
                    </span>
                  </div>
                )}

                {(order.returnPickupDate || order.returnedDate || order.peerRating) && (
                  <div className="mt-4 rounded-md bg-surface-muted px-4 py-3 text-xs text-ink-muted">
                    {order.stage === 'returned' ? (
                      <>
                        <span className="font-semibold text-forest">
                          Return verified:
                        </span>{' '}
                        Condition checked as{' '}
                        <span className="font-medium text-ink">
                          {order.returnCondition ?? 'Good'}
                        </span>
                        {order.returnNotes ? ` — ${order.returnNotes}` : ''} Copy is back
                        on the catalog.
                        {order.peerRating ? (
                          <span className="mt-1 flex items-center gap-1 text-ink">
                            <Star className="h-3 w-3 fill-amber-ink text-amber-ink" aria-hidden="true" />
                            <span className="font-mono tabular-nums font-medium">
                              {order.peerRating}/5
                            </span>
                            {order.peerReview ? (
                              <span className="text-ink-muted">— “{order.peerReview}”</span>
                            ) : null}
                          </span>
                        ) : null}
                      </>
                    ) : (
                      <>
                        <span className="font-semibold text-ink">Return pickup:</span>{' '}
                        {order.returnMethod
                          ? DELIVERY_METHOD_LABELS[order.returnMethod]
                          : DELIVERY_METHOD_LABELS[order.deliveryMethod]}{' '}
                        on{' '}
                        <span className="font-mono tabular-nums text-ink">
                          {formatMonthDay(order.returnPickupDate)}
                        </span>
                        {order.returnNotes ? ` — ${order.returnNotes}` : ''}
                      </>
                    )}
                  </div>
                )}

                <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-4">
                  <p className="text-xs text-ink-subtle">
                    Latest update:{' '}
                    <span className="text-ink-muted">
                      {order.history[order.history.length - 1]?.note}
                    </span>
                  </p>

                  <div className="flex flex-wrap items-center gap-2.5">
                    {order.stage === 'packed' && (
                      <button
                        type="button"
                        onClick={() =>
                          onAdvanceStage(
                            order.id,
                            'outbound_transit',
                            `Picked up via ${DELIVERY_METHOD_LABELS[order.deliveryMethod].toLowerCase()}.`
                          )
                        }
                        className="rounded-md bg-forest px-4 py-2 text-xs font-medium text-white cursor-pointer hover:bg-forest-hover whitespace-nowrap"
                      >
                        Mark out for delivery
                      </button>
                    )}

                    {order.stage === 'outbound_transit' && (
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={4}
                          value={handoverOtpByOrder[order.id] ?? ''}
                          onChange={(e) =>
                            setHandoverOtpByOrder((prev) => ({
                              ...prev,
                              [order.id]: e.target.value.replace(/\D/g, '').slice(0, 4),
                            }))
                          }
                          placeholder="OTP (opt.)"
                          aria-label="4-digit handover OTP"
                          className="h-9 w-24 rounded-md border border-line bg-surface px-2.5 font-mono text-xs tracking-[0.12em] tabular-nums text-ink placeholder:tracking-normal focus:border-forest"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            onAdvanceStage(
                              order.id,
                              'delivered',
                              'Delivered cleanly. Return window is now active.',
                              handoverOtpByOrder[order.id] || undefined
                            )
                          }
                          className="rounded-md bg-forest px-4 py-2 text-xs font-medium text-white cursor-pointer hover:bg-forest-hover whitespace-nowrap"
                        >
                          Confirm delivered
                        </button>
                      </div>
                    )}

                    {order.stage === 'delivered' && (
                      <>
                        {order.extensionsUsed < 2 && (
                          <button
                            type="button"
                            onClick={() => onExtendDueDate(order.id)}
                            className="rounded-md border border-line-strong px-3.5 py-2 text-xs font-medium text-ink cursor-pointer hover:bg-surface-muted whitespace-nowrap"
                          >
                            Extend due date (+7 days)
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openScheduleReturn(order)}
                          className="inline-flex items-center gap-1.5 rounded-md bg-forest px-4 py-2 text-xs font-medium text-white cursor-pointer hover:bg-forest-hover whitespace-nowrap"
                        >
                          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                          Schedule return pickup
                        </button>
                      </>
                    )}

                    {order.stage === 'return_scheduled' && (
                      <button
                        type="button"
                        onClick={() =>
                          onAdvanceStage(
                            order.id,
                            'return_transit',
                            'Return parcel collected and en route back to owner.'
                          )
                        }
                        className="rounded-md bg-forest px-4 py-2 text-xs font-medium text-white cursor-pointer hover:bg-forest-hover whitespace-nowrap"
                      >
                        Mark return in transit
                      </button>
                    )}

                    {order.stage === 'return_transit' && (
                      <button
                        type="button"
                        onClick={() => openVerifyReturn(order)}
                        className="rounded-md bg-forest px-4 py-2 text-xs font-medium text-white cursor-pointer hover:bg-forest-hover whitespace-nowrap"
                      >
                        Confirm book returned
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Schedule Return Pickup Modal */}
      {returnModalOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          onClick={() => setReturnModalOrder(null)}
        >
          <div
            className="w-full max-w-[480px] rounded-lg border border-line bg-surface p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-display text-xl text-ink">
                  Schedule book return
                </h3>
                <p className="mt-1 text-xs text-ink-muted">
                  {returnModalOrder.bookTitle} ·{' '}
                  <span className="font-mono tabular-nums">
                    {returnModalOrder.trackingCode}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReturnModalOrder(null)}
                aria-label="Close modal"
                className="p-1.5 text-ink-muted hover:text-ink cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleScheduleSubmit} className="mt-5 space-y-4">
              <div>
                <span className="mb-1.5 block text-xs font-medium text-ink">
                  Return method
                </span>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {(['courier', 'locker', 'pickup'] as DeliveryMethod[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setReturnMethod(m)}
                      className={`rounded-md border px-2.5 py-2 text-xs font-medium cursor-pointer ${
                        returnMethod === m
                          ? 'border-forest bg-forest-soft text-forest'
                          : 'border-line text-ink-muted hover:text-ink'
                      }`}
                    >
                      {m === 'courier'
                        ? 'Courier'
                        : m === 'locker'
                        ? 'Book locker'
                        : 'Handover'}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="return-pickup-date"
                  className="mb-1.5 block text-xs font-medium text-ink"
                >
                  Pickup or drop-off date
                </label>
                <input
                  id="return-pickup-date"
                  type="date"
                  required
                  value={returnDate}
                  onChange={(e) => setReturnDate(e.target.value)}
                  className="h-10 w-full rounded-md border border-line bg-surface px-3 font-mono text-sm tabular-nums text-ink focus:border-forest"
                />
              </div>

              <div>
                <label
                  htmlFor="return-note-input"
                  className="mb-1.5 block text-xs font-medium text-ink"
                >
                  Packaging &amp; return notes
                </label>
                <textarea
                  id="return-note-input"
                  rows={2}
                  value={returnNote}
                  onChange={(e) => setReturnNote(e.target.value)}
                  className="w-full rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink focus:border-forest"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setReturnModalOrder(null)}
                  className="rounded-md border border-line-strong px-4 py-2 text-xs font-medium text-ink cursor-pointer hover:bg-surface-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-md bg-forest px-4 py-2 text-xs font-medium text-white cursor-pointer hover:bg-forest-hover"
                >
                  Confirm return pickup
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Verify Return Receipt Modal */}
      {verifyModalOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          onClick={() => setVerifyModalOrder(null)}
        >
          <div
            className="w-full max-w-[480px] rounded-lg border border-line bg-surface p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-display text-xl text-ink">
                  Verify returned copy
                </h3>
                <p className="mt-1 text-xs text-ink-muted">
                  Confirming return will relist “{verifyModalOrder.bookTitle}” as
                  available.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setVerifyModalOrder(null)}
                aria-label="Close modal"
                className="p-1.5 text-ink-muted hover:text-ink cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleVerifySubmit} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="verify-condition-select"
                    className="mb-1.5 block text-xs font-medium text-ink"
                  >
                    Condition upon return
                  </label>
                  <select
                    id="verify-condition-select"
                    value={verifyCondition}
                    onChange={(e) =>
                      setVerifyCondition(e.target.value as BookCondition)
                    }
                    className="h-10 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink focus:border-forest"
                  >
                    {BOOK_CONDITIONS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="verify-otp-input"
                    className="mb-1.5 block text-xs font-medium text-ink"
                  >
                    Return OTP (optional)
                  </label>
                  <input
                    id="verify-otp-input"
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    value={verifyOtp}
                    onChange={(e) =>
                      setVerifyOtp(e.target.value.replace(/\D/g, '').slice(0, 4))
                    }
                    placeholder={`Code: ${verifyModalOrder.returnOtp}`}
                    className="h-10 w-full rounded-md border border-line bg-surface px-3 font-mono text-sm tracking-[0.16em] tabular-nums text-ink placeholder:tracking-normal focus:border-forest"
                  />
                </div>
              </div>

              <div>
                <span className="mb-1.5 block text-xs font-medium text-ink">
                  Rate {verifyModalOrder.counterpartyName}&apos;s exchange reliability
                </span>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      aria-label={`Rate ${star} out of 5`}
                      onClick={() => setVerifyRating(star)}
                      className="rounded-md border border-line p-1.5 hover:bg-surface-muted cursor-pointer"
                    >
                      <Star
                        className={`h-4 w-4 ${
                          star <= verifyRating
                            ? 'fill-amber-ink text-amber-ink'
                            : 'text-ink-subtle'
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  ))}
                  <span className="ml-2 font-mono text-xs tabular-nums text-ink-muted">
                    {verifyRating}/5
                  </span>
                </div>
              </div>

              <div>
                <label
                  htmlFor="verify-review-input"
                  className="mb-1.5 block text-xs font-medium text-ink"
                >
                  Short peer review (optional)
                </label>
                <input
                  id="verify-review-input"
                  type="text"
                  value={verifyReview}
                  onChange={(e) => setVerifyReview(e.target.value)}
                  placeholder="e.g., On time, clean copy, smooth campus handover"
                  className="h-10 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink focus:border-forest"
                />
              </div>

              <div>
                <label
                  htmlFor="verify-note-input"
                  className="mb-1.5 block text-xs font-medium text-ink"
                >
                  Inspection notes
                </label>
                <textarea
                  id="verify-note-input"
                  rows={2}
                  value={verifyNote}
                  onChange={(e) => setVerifyNote(e.target.value)}
                  className="w-full rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink focus:border-forest"
                />
              </div>

              {verifyError && (
                <p className="text-xs font-medium text-crimson" role="alert">
                  {verifyError}
                </p>
              )}

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setVerifyModalOrder(null)}
                  className="rounded-md border border-line-strong px-4 py-2 text-xs font-medium text-ink cursor-pointer hover:bg-surface-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-md bg-forest px-4 py-2 text-xs font-medium text-white cursor-pointer hover:bg-forest-hover"
                >
                  Complete return &amp; relist
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Dispatch & Fee Slip Modal */}
      {slipOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          onClick={() => setSlipOrder(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-[540px] overflow-y-auto rounded-lg border border-line bg-surface p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-line pb-4">
              <div>
                <p className="font-mono text-xs tabular-nums text-forest">
                  {slipOrder.trackingCode}
                </p>
                <h3 className="mt-1 font-display text-2xl text-ink">
                  Dispatch &amp; Fee Slip
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSlipOrder(null)}
                aria-label="Close slip"
                className="p-1.5 text-ink-muted hover:text-ink cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <dl className="mt-4 divide-y divide-line text-xs">
              <div className="flex justify-between gap-4 py-2.5">
                <dt className="text-ink-muted">Book</dt>
                <dd className="text-right font-medium text-ink">
                  {slipOrder.bookTitle}
                </dd>
              </div>
              <div className="flex justify-between gap-4 py-2.5">
                <dt className="text-ink-muted">Book rental cost</dt>
                <dd className="font-mono tabular-nums font-medium text-forest">
                  ₹0 (Free student exchange)
                </dd>
              </div>
              <div className="flex justify-between gap-4 py-2.5">
                <dt className="text-ink-muted">
                  Delivery fee ({slipOrder.distanceKm.toFixed(1)} km · ₹5/10 km)
                </dt>
                <dd className="font-mono tabular-nums font-medium text-ink">
                  {formatInr(slipOrder.deliveryFeeInr)}
                </dd>
              </div>
              <div className="flex justify-between gap-4 py-2.5">
                <dt className="text-ink-muted">
                  {slipOrder.role === 'lending' ? 'Recipient' : 'Owner'}
                </dt>
                <dd className="text-right text-ink">{slipOrder.counterpartyName}</dd>
              </div>
              <div className="flex justify-between gap-4 py-2.5">
                <dt className="text-ink-muted">Address / Locker</dt>
                <dd className="max-w-[60%] text-right text-ink">
                  {slipOrder.deliveryAddress}
                </dd>
              </div>
              <div className="flex justify-between gap-4 py-2.5">
                <dt className="text-ink-muted">Latest courier GPS</dt>
                <dd className="font-mono tabular-nums text-ink">
                  {slipOrder.courierCoords.lat.toFixed(4)},{' '}
                  {slipOrder.courierCoords.lng.toFixed(4)}
                </dd>
              </div>
              <div className="flex justify-between gap-4 py-2.5">
                <dt className="text-ink-muted">Return due date</dt>
                <dd className="font-mono tabular-nums font-medium text-ink">
                  {formatShortDate(slipOrder.dueDate)}
                </dd>
              </div>
            </dl>

            <div className="mt-6 border-t border-line pt-4">
              <h4 className="text-xs font-semibold text-ink">Movement history</h4>
              <ol className="mt-3 space-y-3">
                {slipOrder.history.map((evt, idx) => (
                  <li key={`${evt.stage}_${idx}`} className="text-xs">
                    <div className="flex items-baseline justify-between gap-4">
                      <span className="font-medium text-ink">{evt.label}</span>
                      <span className="shrink-0 font-mono text-[11px] tabular-nums text-ink-subtle">
                        {formatShortDate(evt.timestamp)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-ink-muted">{evt.note}</p>
                  </li>
                ))}
              </ol>
            </div>

            <div className="mt-6 flex justify-end border-t border-line pt-4">
              <button
                type="button"
                onClick={() => setSlipOrder(null)}
                className="rounded-md bg-forest px-4 py-2 text-xs font-medium text-white cursor-pointer hover:bg-forest-hover"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
