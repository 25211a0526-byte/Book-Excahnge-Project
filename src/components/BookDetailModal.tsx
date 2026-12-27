import { FormEvent, useEffect, useState } from 'react';
import { Bookmark, LocateFixed, MessageSquare, ShoppingBag, Star, X } from 'lucide-react';
import {
  Book,
  DeliveryMethod,
  GeoPoint,
  PlatformSettings,
  RequestType,
  UserProfile,
} from '../types';
import {
  calculateDeliveryFeeInr,
  calculateDistanceKm,
  DELIVERY_METHOD_LABELS,
  formatInr,
  SAFE_CAMPUS_SPOTS,
  STUDY_STAGE_LABELS,
} from '../utils/storage';
import { BookCover } from './BookCover';

interface BookDetailModalProps {
  book: Book | null;
  myAvailableBooks: Book[];
  profile: UserProfile | null;
  settings: PlatformSettings;
  isSaved: boolean;
  onToggleSave: (bookId: string) => Promise<void>;
  onAddToCart: (payload: {
    bookId: string;
    mode: 'borrow' | 'exchange' | 'donate';
    offeredBookId?: string;
  }) => Promise<void>;
  onClose: () => void;
  onRequireAuth: (message: string) => void;
  onMessageOwner: (ownerId: string) => void;
  onSubmitRequest: (payload: {
    book: Book;
    type: RequestType;
    offeredBookId?: string;
    deliveryMethod: DeliveryMethod;
    deliveryAddress: string;
    recipientPhone: string;
    preferredWindow: string;
    distanceKm: number;
    dropoffCoords?: GeoPoint;
    returnDays: number;
    note: string;
  }) => Promise<void>;
  onEditOwnBook: (book: Book) => void;
}

const DELIVERY_WINDOWS = [
  'Morning (9 AM – 12 PM)',
  'Afternoon (1 PM – 5 PM)',
  'Weekday evening (5 PM – 8 PM)',
  'Saturday morning (9 AM – 12 PM)',
];

export function BookDetailModal({
  book,
  myAvailableBooks,
  profile,
  settings,
  isSaved,
  onToggleSave,
  onAddToCart,
  onClose,
  onRequireAuth,
  onMessageOwner,
  onSubmitRequest,
  onEditOwnBook,
}: BookDetailModalProps) {
  const [requestType, setRequestType] = useState<RequestType>('borrow');
  const [offeredBookId, setOfferedBookId] = useState('');
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>('courier');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [preferredWindow, setPreferredWindow] = useState(DELIVERY_WINDOWS[0]);
  const [distanceKm, setDistanceKm] = useState(6.5);
  const [dropoffCoords, setDropoffCoords] = useState<GeoPoint | undefined>(
    undefined
  );
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [addingToCart, setAddingToCart] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!book) return;
    setRequestType(
      book.mode === 'donate'
        ? 'donate'
        : book.mode === 'exchange'
        ? 'exchange'
        : 'borrow'
    );
    setOfferedBookId(myAvailableBooks[0]?.id ?? '');
    const defaultMethod = book.deliveryMethods[0] ?? 'courier';
    setDeliveryMethod(defaultMethod);
    setDeliveryAddress(
      defaultMethod === 'locker'
        ? `${book.ownerNeighborhood} Smart Book Locker`
        : profile?.defaultAddress || ''
    );
    setRecipientPhone(profile?.phone || '');
    const baseDistance =
      book.pickupCoords && profile?.coords
        ? calculateDistanceKm(book.pickupCoords, profile.coords)
        : 6.5;
    setDistanceKm(Math.min(40, Math.max(1, baseDistance)));
    setDropoffCoords(profile?.coords);
    setGpsStatus(null);
    setNote('');
    setError('');
  }, [book, myAvailableBooks, profile]);

  useEffect(() => {
    if (!book) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [book, onClose]);

  if (!book) return null;

  const isOwnBook = Boolean(profile && book.ownerId === profile.id);
  const isInCart = Boolean(profile?.cart?.some((c) => c.bookId === book.id));
  const canExchange =
    (book.mode === 'exchange' || book.mode === 'both') &&
    myAvailableBooks.length > 0;
  const canBorrow = book.mode === 'borrow' || book.mode === 'both';
  const canDonate = book.mode === 'donate';

  const deliveryFeeInr = calculateDeliveryFeeInr(distanceKm, deliveryMethod);

  const handleMethodChange = (method: DeliveryMethod) => {
    setDeliveryMethod(method);
    if (method === 'locker') {
      setDeliveryAddress(`${book.ownerNeighborhood} Smart Book Locker`);
    } else if (method === 'pickup') {
      setDeliveryAddress(`${book.ownerNeighborhood} Campus Library Steps`);
    } else {
      setDeliveryAddress(profile?.defaultAddress || '');
    }
  };

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      setGpsStatus('GPS is unavailable in this browser. Adjust distance below.');
      return;
    }
    setGpsStatus('Detecting your location…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const myPoint: GeoPoint = {
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
          label: 'Your GPS location',
        };
        setDropoffCoords(myPoint);
        if (book.pickupCoords) {
          const km = calculateDistanceKm(book.pickupCoords, myPoint);
          setDistanceKm(Math.min(100, Math.max(1, km)));
        }
        setGpsStatus(
          `GPS locked (${myPoint.lat.toFixed(3)}, ${myPoint.lng.toFixed(3)}).`
        );
      },
      () => {
        setGpsStatus('Location denied. Adjust the distance slider manually.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!profile) {
      onRequireAuth('Sign in or create a student account to take this book.');
      return;
    }
    if (requestType === 'exchange' && !offeredBookId) {
      setError('Select one of your available books to offer in exchange.');
      return;
    }
    if (!deliveryAddress.trim()) {
      setError('Please enter a delivery address or pickup spot.');
      return;
    }
    if (!recipientPhone.trim()) {
      setError('Please enter a contact phone number for delivery.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await onSubmitRequest({
        book,
        type: requestType,
        offeredBookId: requestType === 'exchange' ? offeredBookId : undefined,
        deliveryMethod,
        deliveryAddress: deliveryAddress.trim(),
        recipientPhone: recipientPhone.trim(),
        preferredWindow,
        distanceKm,
        dropoffCoords,
        returnDays: book.returnDays,
        note: note.trim(),
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to submit request.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="book-detail-title"
      onClick={onClose}
    >
      <div
        className="relative max-h-[92vh] w-full max-w-[980px] overflow-y-auto rounded-lg border border-line bg-surface shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-surface px-6 py-4">
          <div className="flex items-center gap-2 text-xs text-ink-muted">
            <span>
              {book.category === 'academic' ? 'Academic' : 'Non-Academic'}
            </span>
            <span aria-hidden="true">·</span>
            <span>{STUDY_STAGE_LABELS[book.studyStage]}</span>
            <span aria-hidden="true">·</span>
            <span>{book.genre}</span>
            {book.semester && (
              <>
                <span aria-hidden="true">·</span>
                <span>{book.semester}</span>
              </>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (!profile) {
                  onRequireAuth('Sign in to save books to your reading list.');
                  return;
                }
                void onToggleSave(book.id);
              }}
              className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium cursor-pointer transition-colors ${
                isSaved
                  ? 'border-forest bg-forest-soft text-forest'
                  : 'border-line text-ink-muted hover:bg-surface-muted hover:text-ink'
              }`}
            >
              <Bookmark
                className={`h-3.5 w-3.5 ${isSaved ? 'fill-forest' : ''}`}
                aria-hidden="true"
              />
              {isSaved ? 'Saved' : 'Save'}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close book details"
              className="inline-flex h-9 w-9 items-center justify-center rounded-md text-ink-muted cursor-pointer hover:bg-surface-muted hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-8 p-6 lg:grid-cols-12 lg:p-8">
          {/* Left: Cover & Specs */}
          <div className="space-y-5 lg:col-span-5">
            <div className="overflow-hidden rounded-md border border-line">
              <BookCover
                title={book.title}
                author={book.author}
                coverImage={book.coverImage}
                clothTheme={book.clothTheme}
              />
            </div>

            <dl className="divide-y divide-line border-t border-b border-line text-xs">
              {book.courseCode && (
                <div className="flex justify-between py-2.5">
                  <dt className="text-ink-muted">Course code</dt>
                  <dd className="font-mono text-ink">{book.courseCode}</dd>
                </div>
              )}
              {book.edition && (
                <div className="flex justify-between py-2.5">
                  <dt className="text-ink-muted">Edition</dt>
                  <dd className="font-medium text-ink">{book.edition}</dd>
                </div>
              )}
              <div className="flex justify-between py-2.5">
                <dt className="text-ink-muted">Binding</dt>
                <dd className="font-medium text-ink">{book.binding}</dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-ink-muted">Condition</dt>
                <dd className="font-medium text-ink">{book.condition}</dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-ink-muted">Length / Year</dt>
                <dd className="font-mono tabular-nums text-ink">
                  {book.pages}p · {book.year}
                </dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-ink-muted">ISBN</dt>
                <dd className="font-mono tabular-nums text-ink">
                  {book.isbn || '—'}
                </dd>
              </div>
            </dl>
          </div>

          {/* Right: Owner, Pricing Breakdown & Request Form */}
          <div className="flex flex-col gap-5 lg:col-span-7">
            <div>
              <h2
                id="book-detail-title"
                className="font-display text-3xl leading-[1.15] font-normal tracking-[-0.02em] text-ink"
              >
                {book.title}
              </h2>
              <p className="mt-1 text-base text-ink-muted">{book.author}</p>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-b border-line py-3">
                <div className="text-xs text-ink-muted">
                  Given by{' '}
                  <strong className="font-medium text-ink">
                    {isOwnBook ? 'You' : book.ownerName}
                  </strong>
                  <span className="mx-1.5" aria-hidden="true">
                    ·
                  </span>
                  <span>{book.ownerDepartment}</span>
                  <span className="mx-1.5" aria-hidden="true">
                    ·
                  </span>
                  <span>{book.ownerNeighborhood}</span>
                  {(book.ownerRating && book.ownerRating > 0) ||
                  (book.ownerCompletedReturns && book.ownerCompletedReturns > 0) ? (
                    <>
                      <span className="mx-1.5" aria-hidden="true">
                        ·
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono text-[11px] tabular-nums text-ink">
                        {book.ownerRating && book.ownerRating > 0 && (
                          <>
                            <Star className="h-3 w-3 fill-amber-ink text-amber-ink" aria-hidden="true" />
                            {book.ownerRating.toFixed(1)}
                          </>
                        )}
                        {book.ownerCompletedReturns && book.ownerCompletedReturns > 0 && (
                          <span className="text-ink-muted">
                            ({book.ownerCompletedReturns}{' '}
                            {book.ownerCompletedReturns === 1 ? 'return' : 'returns'})
                          </span>
                        )}
                      </span>
                    </>
                  ) : null}
                </div>

                {!isOwnBook && (
                  <button
                    type="button"
                    onClick={() => onMessageOwner(book.ownerId)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-forest hover:underline cursor-pointer whitespace-nowrap"
                  >
                    <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                    Connect &amp; message
                  </button>
                )}
              </div>
            </div>

            <p className="text-sm leading-[1.65] text-ink">{book.description}</p>

            <div className="rounded-md bg-surface-muted px-4 py-3 text-xs leading-relaxed text-ink-muted">
              <span className="font-semibold text-ink">Condition note: </span>
              {book.conditionNotes}
            </div>

            {/* Pricing Breakdown (₹0 Book + ₹5/10km delivery) */}
            <div className="rounded-md border border-line bg-paper p-4">
              <div className="flex items-baseline justify-between text-xs text-ink-muted">
                <span>Book price (student exchange)</span>
                <span className="font-mono font-medium tabular-nums text-forest">
                  ₹0
                </span>
              </div>
              <div className="mt-2 flex items-baseline justify-between text-xs text-ink-muted">
                <span>
                  Delivery fee{' '}
                  {deliveryMethod === 'pickup'
                    ? '(Direct campus handover)'
                    : `(${distanceKm.toFixed(1)} km · ₹5 per 10 km)`}
                </span>
                <span className="font-mono font-medium tabular-nums text-ink">
                  {formatInr(deliveryFeeInr)}
                </span>
              </div>
              <div className="mt-2.5 flex items-baseline justify-between border-t border-line pt-2.5 text-sm font-semibold text-ink">
                <span>Total to pay</span>
                <span className="font-mono tabular-nums text-forest">
                  {formatInr(deliveryFeeInr)}
                </span>
              </div>
            </div>

            <div className="pt-1">
              {isOwnBook ? (
                <button
                  type="button"
                  onClick={() => onEditOwnBook(book)}
                  className="rounded-md bg-forest px-5 py-2.5 text-sm font-medium text-white cursor-pointer hover:bg-forest-hover"
                >
                  Edit this listing
                </button>
              ) : book.status !== 'available' ? (
                <div className="rounded-md border border-line bg-paper p-4 text-sm text-ink-muted">
                  This book is currently out with another student. Once its return is
                  verified, it becomes available again automatically.
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="rounded-md border border-line bg-surface-muted px-3.5 py-2.5 text-[11px] text-ink-muted">
                    {canDonate ? (
                      <>
                        <strong className="text-forest">Free Donation:</strong> This copy is given away for ₹0 book cost (no return required).
                      </>
                    ) : (
                      <>
                        <strong className="text-ink">Borrowing policy:</strong> Due date is <strong className="text-ink">{settings.defaultBorrowDays} days after delivery</strong>. Late fine is <strong className="text-ink">₹{settings.fineRatePerDay}/day</strong>.
                      </>
                    )}
                  </div>

                  {canDonate ? (
                    <div className="rounded-md border border-forest/30 bg-forest-soft px-3.5 py-2 text-xs font-medium text-forest">
                      Claiming free donated copy
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2 rounded-lg bg-surface-muted p-1">
                      <button
                        type="button"
                        disabled={!canBorrow}
                        onClick={() => setRequestType('borrow')}
                        className={`rounded-md px-3 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
                          requestType === 'borrow'
                            ? 'bg-surface text-ink shadow-xs'
                            : 'text-ink-muted hover:text-ink'
                        } ${!canBorrow ? 'cursor-not-allowed opacity-45' : 'cursor-pointer'}`}
                      >
                        Borrow &amp; Return ({settings.defaultBorrowDays}d)
                      </button>
                      <button
                        type="button"
                        disabled={!canExchange}
                        onClick={() => setRequestType('exchange')}
                        className={`rounded-md px-3 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
                          requestType === 'exchange'
                            ? 'bg-surface text-ink shadow-xs'
                            : 'text-ink-muted hover:text-ink'
                        } ${!canExchange ? 'cursor-not-allowed opacity-45' : 'cursor-pointer'}`}
                      >
                        1-for-1 Swap
                      </button>
                    </div>
                  )}

                  {book.mode !== 'borrow' && book.mode !== 'donate' && profile && myAvailableBooks.length === 0 && (
                    <p className="text-xs text-amber-ink">
                      Post an available book on your shelf to unlock 1-for-1 swaps.
                    </p>
                  )}

                  {requestType === 'exchange' && myAvailableBooks.length > 0 && (
                    <div>
                      <label
                        htmlFor="offer-book-select"
                        className="mb-1.5 block text-xs font-medium text-ink"
                      >
                        Offer one of your books in return
                      </label>
                      <select
                        id="offer-book-select"
                        value={offeredBookId}
                        onChange={(e) => setOfferedBookId(e.target.value)}
                        className="h-10 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink focus:border-forest"
                      >
                        {myAvailableBooks.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.title} — {b.condition}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div>
                    <span className="mb-1.5 block text-xs font-medium text-ink">
                      Delivery option
                    </span>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      {book.deliveryMethods.map((method) => (
                        <button
                          key={method}
                          type="button"
                          onClick={() => handleMethodChange(method)}
                          className={`rounded-md border px-3 py-2 text-left text-xs font-medium cursor-pointer transition-colors ${
                            deliveryMethod === method
                              ? 'border-forest bg-forest-soft text-forest'
                              : 'border-line bg-surface text-ink-muted hover:text-ink'
                          }`}
                        >
                          {DELIVERY_METHOD_LABELS[method]}
                          <span className="mt-0.5 block font-mono text-[11px] tabular-nums opacity-80">
                            {method === 'pickup'
                              ? '₹0'
                              : formatInr(
                                  calculateDeliveryFeeInr(distanceKm, method)
                                )}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Distance & GPS tracing calculator */}
                  {deliveryMethod !== 'pickup' && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <label htmlFor="distance-slider" className="font-medium text-ink">
                          Distance between pickup &amp; drop-off:{' '}
                          <span className="font-mono tabular-nums text-forest">
                            {distanceKm.toFixed(1)} km
                          </span>
                        </label>
                        <button
                          type="button"
                          onClick={handleUseGps}
                          className="inline-flex items-center gap-1 text-xs font-medium text-forest hover:underline cursor-pointer"
                        >
                          <LocateFixed className="h-3.5 w-3.5" aria-hidden="true" />
                          Use my GPS
                        </button>
                      </div>
                      <input
                        id="distance-slider"
                        type="range"
                        min="1"
                        max="40"
                        step="0.5"
                        value={distanceKm}
                        onChange={(e) => setDistanceKm(Number(e.target.value))}
                        className="w-full accent-forest"
                      />
                      <div className="flex justify-between font-mono text-[10px] tabular-nums text-ink-subtle">
                        <span>1–10 km: ₹5</span>
                        <span>11–20 km: ₹10</span>
                        <span>21–30 km: ₹15</span>
                        <span>31–40 km: ₹20</span>
                      </div>
                      {gpsStatus && (
                        <p className="text-[11px] text-ink-muted">{gpsStatus}</p>
                      )}
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label
                        htmlFor="delivery-address"
                        className="mb-1 block text-xs font-medium text-ink"
                      >
                        Delivery address / hostel / locker
                      </label>
                      <input
                        id="delivery-address"
                        type="text"
                        value={deliveryAddress}
                        onChange={(e) => setDeliveryAddress(e.target.value)}
                        placeholder="Hostel block, apartment, or locker location"
                        className="h-10 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink focus:border-forest"
                      />
                      {(deliveryMethod === 'pickup' || deliveryMethod === 'locker') && (
                        <div className="mt-2">
                          <span className="block text-[11px] text-ink-subtle mb-1.5">
                            Safe public campus spots (tap to select):
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {SAFE_CAMPUS_SPOTS.map((spot) => {
                              const label = `${book.ownerNeighborhood} · ${spot}`;
                              return (
                                <button
                                  key={spot}
                                  type="button"
                                  onClick={() => setDeliveryAddress(label)}
                                  className={`rounded-md border px-2.5 py-1 text-[11px] font-medium cursor-pointer transition-colors ${
                                    deliveryAddress === label
                                      ? 'border-forest bg-forest-soft text-forest'
                                      : 'border-line bg-paper text-ink-muted hover:text-ink'
                                  }`}
                                >
                                  {spot}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="recipient-phone"
                        className="mb-1 block text-xs font-medium text-ink"
                      >
                        Phone number
                      </label>
                      <input
                        id="recipient-phone"
                        type="tel"
                        value={recipientPhone}
                        onChange={(e) => setRecipientPhone(e.target.value)}
                        placeholder="+91 98..."
                        className="h-10 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink focus:border-forest"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="preferred-window"
                        className="mb-1 block text-xs font-medium text-ink"
                      >
                        Preferred time
                      </label>
                      <select
                        id="preferred-window"
                        value={preferredWindow}
                        onChange={(e) => setPreferredWindow(e.target.value)}
                        className="h-10 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink focus:border-forest"
                      >
                        {DELIVERY_WINDOWS.map((win) => (
                          <option key={win} value={win}>
                            {win}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="request-note"
                      className="mb-1 block text-xs font-medium text-ink"
                    >
                      Note to {book.ownerName} (optional)
                    </label>
                    <input
                      id="request-note"
                      type="text"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="When you need it or return preference"
                      className="h-10 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink focus:border-forest"
                    />
                  </div>

                  {error && (
                    <p className="text-xs font-medium text-crimson" role="alert">
                      {error}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
                    <button
                      type="button"
                      onClick={onClose}
                      className="rounded-md border border-line-strong px-4 py-2.5 text-sm font-medium text-ink cursor-pointer hover:bg-surface-muted"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={addingToCart || isInCart}
                      onClick={async () => {
                        if (!profile) {
                          onRequireAuth('Sign in to add books to your borrowing cart.');
                          return;
                        }
                        if (requestType === 'exchange' && !offeredBookId) {
                          setError('Select one of your books to offer in exchange.');
                          return;
                        }
                        setAddingToCart(true);
                        setError('');
                        try {
                          await onAddToCart({
                            bookId: book.id,
                            mode: requestType,
                            offeredBookId: requestType === 'exchange' ? offeredBookId : undefined,
                          });
                        } catch (err) {
                          setError(err instanceof Error ? err.message : 'Could not add to cart.');
                        } finally {
                          setAddingToCart(false);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-md border border-forest px-4 py-2.5 text-sm font-medium text-forest cursor-pointer hover:bg-forest-soft disabled:cursor-default disabled:opacity-60 whitespace-nowrap"
                    >
                      <ShoppingBag className="h-4 w-4" />
                      {isInCart ? 'In Cart' : addingToCart ? 'Adding…' : 'Add to Cart'}
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="rounded-md bg-forest px-5 py-2.5 text-sm font-medium text-white cursor-pointer hover:bg-forest-hover disabled:opacity-60 whitespace-nowrap"
                    >
                      {submitting
                        ? 'Sending…'
                        : !profile
                        ? 'Sign in to take book'
                        : canDonate
                        ? `Claim donation · ${formatInr(deliveryFeeInr)}`
                        : `Request now · ${formatInr(deliveryFeeInr)}`}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
