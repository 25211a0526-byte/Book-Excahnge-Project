import { useEffect, useState } from 'react';
import { MapPin, ShoppingBag, Trash2, X } from 'lucide-react';
import {
  Book,
  DeliveryMethod,
  PlatformSettings,
  UserProfile,
} from '../types';
import {
  calculateDeliveryFeeInr,
  DELIVERY_METHOD_LABELS,
  formatInr,
  SAFE_CAMPUS_SPOTS,
} from '../utils/storage';

interface CartModalProps {
  open: boolean;
  onClose: () => void;
  currentUser: UserProfile | null;
  books: Book[];
  settings: PlatformSettings;
  onRemoveItem: (itemId: string) => Promise<void>;
  onCheckout: (payload: {
    deliveryMethod: DeliveryMethod;
    deliveryAddress: string;
    recipientPhone: string;
    preferredWindow: string;
    distanceKm: number;
    note: string;
  }) => Promise<void>;
}

const WINDOWS = [
  'Morning (9 AM – 12 PM)',
  'Afternoon (1 PM – 5 PM)',
  'Evening (5 PM – 8 PM)',
];

export function CartModal({
  open,
  onClose,
  currentUser,
  books,
  settings,
  onRemoveItem,
  onCheckout,
}: CartModalProps) {
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>('pickup');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [preferredWindow, setPreferredWindow] = useState(WINDOWS[1]);
  const [distanceKm, setDistanceKm] = useState(4);
  const [note, setNote] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open && currentUser) {
      setDeliveryAddress(currentUser.defaultAddress || SAFE_CAMPUS_SPOTS[0]);
      setRecipientPhone(currentUser.phone || '');
      setError('');
    }
  }, [open, currentUser]);

  if (!open) return null;

  const cartItems = currentUser?.cart ?? [];
  const enriched = cartItems.map((item) => ({
    item,
    book: books.find((b) => b.id === item.bookId),
    offeredBook: item.offeredBookId
      ? books.find((b) => b.id === item.offeredBookId)
      : undefined,
  }));

  const perBookFee = calculateDeliveryFeeInr(distanceKm, deliveryMethod);
  const estimatedTotalFee = perBookFee * enriched.length;

  const handleRemove = async (itemId: string) => {
    setBusyId(itemId);
    setError('');
    try {
      await onRemoveItem(itemId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove item.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deliveryAddress.trim() || !recipientPhone.trim()) {
      setError('Enter delivery location and phone number to confirm your order.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await onCheckout({
        deliveryMethod,
        deliveryAddress: deliveryAddress.trim(),
        recipientPhone: recipientPhone.trim(),
        preferredWindow,
        distanceKm,
        note: note.trim(),
      });
      setNote('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not complete checkout.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Borrowing cart"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative flex max-h-[90vh] w-full max-w-[600px] flex-col rounded-md border border-line-strong bg-surface shadow-xl">
        <div className="flex items-center justify-between border-b border-line px-6 py-4">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-4 w-4 text-forest" />
            <h2 className="font-display text-lg font-semibold text-ink">
              Borrowing Cart ({enriched.length})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close cart"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-ink-muted hover:bg-surface-muted hover:text-ink cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {enriched.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm font-medium text-ink">Your cart is empty</p>
              <p className="mt-1 text-xs text-ink-subtle">
                Add books from Explore or any book detail drawer to request them together.
              </p>
            </div>
          ) : (
            <>
              <div className="divide-y divide-line border border-line rounded-md">
                {enriched.map(({ item, book, offeredBook }) => (
                  <div
                    key={item.id}
                    className="flex items-start justify-between gap-4 px-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ink truncate">
                        {book?.title ?? 'Book unavailable'}
                      </p>
                      <p className="text-xs text-ink-muted">
                        {book ? `${book.author} · Owner: ${book.ownerName}` : 'Listing removed'}
                      </p>
                      <p className="mt-1 font-mono text-[11px] text-forest uppercase tracking-wide">
                        {item.mode === 'donate'
                          ? 'Free Donation · ₹0 book cost'
                          : item.mode === 'exchange'
                          ? `Exchange${offeredBook ? ` for "${offeredBook.title}"` : ''}`
                          : `Borrow · ${settings.defaultBorrowDays}d return window`}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemove(item.id)}
                      disabled={busyId === item.id}
                      aria-label={`Remove ${book?.title ?? 'item'}`}
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-ink-subtle hover:bg-surface-muted hover:text-crimson cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="rounded-md border border-line bg-surface-muted px-4 py-3 text-xs text-ink-muted">
                <strong className="font-semibold text-ink">Policy reminder:</strong> Books cost ₹0. Only delivery is charged at ₹5 per 10 km (₹0 for direct campus handover). Due date is <strong className="text-ink">{settings.defaultBorrowDays} days</strong> after delivery; late fine is <strong className="text-ink">₹{settings.fineRatePerDay}/day</strong>.
              </div>

              <form id="cart-checkout-form" onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {(['pickup', 'locker', 'courier'] as DeliveryMethod[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setDeliveryMethod(m)}
                      className={`rounded-md border px-3 py-2.5 text-left text-xs transition-colors cursor-pointer ${
                        deliveryMethod === m
                          ? 'border-forest bg-forest-soft text-forest font-semibold'
                          : 'border-line bg-surface text-ink-muted hover:border-line-strong'
                      }`}
                    >
                      <span className="block">{DELIVERY_METHOD_LABELS[m]}</span>
                      <span className="mt-0.5 block font-mono text-[11px] font-normal">
                        {m === 'pickup' ? '₹0 fee' : `₹${calculateDeliveryFeeInr(distanceKm, m)}/book`}
                      </span>
                    </button>
                  ))}
                </div>

                {deliveryMethod !== 'pickup' && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <label htmlFor="cart-distance" className="font-medium text-ink">
                        Estimated delivery distance
                      </label>
                      <span className="font-mono tabular-nums text-forest">
                        {distanceKm} km · {formatInr(perBookFee)}/book
                      </span>
                    </div>
                    <input
                      id="cart-distance"
                      type="range"
                      min={1}
                      max={40}
                      step={1}
                      value={distanceKm}
                      onChange={(e) => setDistanceKm(Number(e.target.value))}
                      className="w-full accent-forest cursor-pointer"
                    />
                  </div>
                )}

                <div className="space-y-1.5">
                  <label htmlFor="cart-address" className="block text-xs font-medium text-ink">
                    Delivery / handover location
                  </label>
                  <input
                    id="cart-address"
                    type="text"
                    required
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder="Hostel block, flat, or campus gate"
                    className="w-full rounded-md border border-line-strong bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-subtle focus:border-forest focus:outline-none"
                  />
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {SAFE_CAMPUS_SPOTS.map((spot) => (
                      <button
                        key={spot}
                        type="button"
                        onClick={() => setDeliveryAddress(spot)}
                        className="inline-flex items-center gap-1 rounded-sm border border-line bg-surface-muted px-2 py-1 text-[11px] text-ink-muted cursor-pointer hover:border-forest hover:text-forest"
                      >
                        <MapPin className="h-3 w-3" />
                        {spot}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label htmlFor="cart-phone" className="block text-xs font-medium text-ink">
                      Contact phone
                    </label>
                    <input
                      id="cart-phone"
                      type="tel"
                      required
                      value={recipientPhone}
                      onChange={(e) => setRecipientPhone(e.target.value)}
                      placeholder="+91 98765 43210"
                      className="w-full rounded-md border border-line-strong bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-subtle focus:border-forest focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="cart-window" className="block text-xs font-medium text-ink">
                      Preferred window
                    </label>
                    <select
                      id="cart-window"
                      value={preferredWindow}
                      onChange={(e) => setPreferredWindow(e.target.value)}
                      className="w-full rounded-md border border-line-strong bg-surface px-3 py-2 text-sm text-ink focus:border-forest focus:outline-none"
                    >
                      {WINDOWS.map((w) => (
                        <option key={w} value={w}>
                          {w}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="cart-note" className="block text-xs font-medium text-ink">
                    Note for owners (optional)
                  </label>
                  <input
                    id="cart-note"
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Exam prep schedule or handover instructions"
                    className="w-full rounded-md border border-line-strong bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-subtle focus:border-forest focus:outline-none"
                  />
                </div>

                {error && (
                  <p className="text-xs font-medium text-crimson" role="alert">
                    {error}
                  </p>
                )}
              </form>
            </>
          )}
        </div>

        {enriched.length > 0 && (
          <div className="flex items-center justify-between gap-4 border-t border-line bg-surface-muted px-6 py-4">
            <div>
              <p className="text-[11px] text-ink-subtle">Estimated delivery total</p>
              <p className="font-mono text-base font-semibold text-ink tabular-nums">
                {formatInr(estimatedTotalFee)}{' '}
                <span className="text-xs font-normal text-ink-muted">(Books: ₹0)</span>
              </p>
            </div>
            <button
              type="submit"
              form="cart-checkout-form"
              disabled={submitting}
              className="rounded-md bg-forest px-5 py-2.5 text-sm font-medium text-white cursor-pointer transition-colors hover:bg-forest-hover disabled:opacity-60"
            >
              {submitting ? 'Confirming...' : 'Confirm Borrowing Order'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
