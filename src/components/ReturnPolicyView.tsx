import { useState } from 'react';
import { Bell, CalendarClock, CheckCircle2, RotateCcw, ShieldCheck } from 'lucide-react';
import { FineRecord, PlatformSettings, UserProfile } from '../types';
import { formatInr, formatShortDate } from '../utils/storage';

interface ReturnPolicyViewProps {
  settings: PlatformSettings;
  currentUser: UserProfile | null;
  fines: FineRecord[];
  onMarkFinePaid: (fineId: string, paymentRef: string) => Promise<void>;
  onGoToDeliveries: () => void;
  onBrowseBooks: () => void;
}

const LATE_DAY_EXAMPLES = [0, 1, 3, 5, 10];

export function ReturnPolicyView({
  settings,
  currentUser,
  fines,
  onMarkFinePaid,
  onGoToDeliveries,
  onBrowseBooks,
}: ReturnPolicyViewProps) {
  const borrowDays = settings.defaultBorrowDays || 15;
  const fineRate = settings.fineRatePerDay ?? 10;
  const [refDrafts, setRefDrafts] = useState<Record<string, string>>({});
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [fineMsg, setFineMsg] = useState<string | null>(null);
  const [fineErr, setFineErr] = useState<string | null>(null);

  return (
    <div className="mx-auto max-w-[1200px] px-6 py-10 lg:py-12">
      {/* Header */}
      <div className="flex flex-col gap-5 border-b border-line pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.08em] text-forest">
            {settings.collegeName} · College Email &amp; Roll No. Verified
          </p>
          <h1 className="mt-1 font-display text-3xl font-normal tracking-[-0.02em] text-ink">
            Return Policy &amp; Fine Schedule
          </h1>
          <p className="mt-1.5 text-sm text-ink-muted">
            Clear borrowing windows, extensions, campus return pickups, OTP verification, and overdue rules.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onGoToDeliveries}
            className="rounded-md bg-forest px-4 py-2 text-xs font-medium text-white cursor-pointer hover:bg-forest-hover whitespace-nowrap"
          >
            Open Deliveries
          </button>
          <button
            type="button"
            onClick={onBrowseBooks}
            className="rounded-md border border-line-strong bg-surface px-4 py-2 text-xs font-medium text-ink cursor-pointer hover:bg-surface-muted whitespace-nowrap"
          >
            Browse Books
          </button>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-md border border-line bg-surface p-5">
          <p className="font-mono text-[11px] uppercase text-ink-subtle">Borrow Window</p>
          <p className="mt-2 font-display text-3xl font-semibold text-ink tabular-nums">
            {borrowDays} days
          </p>
          <p className="mt-1 text-xs text-ink-muted">Starts on recorded delivery date</p>
        </div>
        <div className="rounded-md border border-line bg-surface p-5">
          <p className="font-mono text-[11px] uppercase text-ink-subtle">Extensions</p>
          <p className="mt-2 font-display text-3xl font-semibold text-ink tabular-nums">
            2 × 7d
          </p>
          <p className="mt-1 text-xs text-ink-muted">Up to +14 extra days total</p>
        </div>
        <div className="rounded-md border border-line bg-surface p-5">
          <p className="font-mono text-[11px] uppercase text-ink-subtle">Return Handover</p>
          <p className="mt-2 font-display text-3xl font-semibold text-forest tabular-nums">
            OTP
          </p>
          <p className="mt-1 text-xs text-ink-muted">Verified campus pickup &amp; drop</p>
        </div>
        <div className="rounded-md border border-line bg-surface p-5">
          <p className="font-mono text-[11px] uppercase text-ink-subtle">Late Return Fine</p>
          <p className="mt-2 font-display text-3xl font-semibold text-ink tabular-nums">
            {fineRate > 0 ? `₹${fineRate}/day` : 'None'}
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            {fineRate > 0 ? 'Applies after due date passes' : 'No late fines currently active'}
          </p>
        </div>
      </div>

      {/* Policy Sections */}
      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-md border border-line bg-surface p-6 space-y-4">
          <div className="flex items-center gap-2 text-ink">
            <CalendarClock className="h-4 w-4 text-forest" aria-hidden="true" />
            <h2 className="font-display text-xl font-normal">Borrowing &amp; Extensions</h2>
          </div>
          <ul className="space-y-3 text-sm text-ink-muted">
            <li className="flex gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-forest" aria-hidden="true" />
              <span>
                The standard borrowing period is <strong className="text-ink">{borrowDays} days</strong> from the recorded delivery date (<span className="font-mono text-xs text-ink">Due Date = Delivery Date + {borrowDays} Days</span>).
              </span>
            </li>
            <li className="flex gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-forest" aria-hidden="true" />
              <span>
                Individual book listings may also indicate custom loan lengths (7, 14, 15, 21, 30, or 60 days) agreed before dispatch.
              </span>
            </li>
            <li className="flex gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-forest" aria-hidden="true" />
              <span>
                Once a book is delivered, you can request up to <strong className="text-ink">2 extensions</strong> of <strong className="text-ink">+7 days</strong> each directly from the <strong className="text-ink">Deliveries</strong> page.
              </span>
            </li>
          </ul>
        </section>

        <section className="rounded-md border border-line bg-surface p-6 space-y-4">
          <div className="flex items-center gap-2 text-ink">
            <RotateCcw className="h-4 w-4 text-forest" aria-hidden="true" />
            <h2 className="font-display text-xl font-normal">Return Process &amp; Verification</h2>
          </div>
          <ol className="space-y-2.5 text-sm text-ink-muted list-decimal list-inside">
            <li>
              Open <strong className="text-ink">Deliveries</strong> and click <strong className="text-ink">Schedule return pickup</strong> (campus pickup, locker drop, or direct handover).
            </li>
            <li>
              Admin assigns a campus volunteer or coordinates collection from your hostel/department spot.
            </li>
            <li>
              Share your <strong className="text-ink">4-digit Return OTP</strong> when handing over the copy.
            </li>
            <li>
              Owner/admin inspects the book&apos;s <strong className="text-ink">condition</strong>, records the return date, and optionally adds a <strong className="text-ink">1–5 reliability rating</strong>.
            </li>
            <li>
              Any overdue fine is calculated, and the book is automatically relisted as <strong className="text-ink">Available</strong>.
            </li>
          </ol>
        </section>

        <section className="rounded-md border border-line bg-surface p-6 space-y-4">
          <div className="flex items-center gap-2 text-ink">
            <ShieldCheck className="h-4 w-4 text-forest" aria-hidden="true" />
            <h2 className="font-display text-xl font-normal">Late Return Fine Schedule</h2>
          </div>
          <p className="text-sm text-ink-muted">
            {fineRate > 0 ? (
              <>
                Books returned past the due date incur <strong className="text-ink">₹{fineRate} per late day</strong> (<span className="font-mono text-xs text-ink">Fine = Late Days × ₹{fineRate}</span>). Admins verify payments or waive fines in <strong className="text-ink">Admin → Fines</strong>.
              </>
            ) : (
              'No late fines are currently enabled. Please still return books on time so fellow students can reuse them.'
            )}
          </p>
          <div className="overflow-hidden rounded-md border border-line">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-line bg-surface-muted font-mono uppercase text-[11px] text-ink-subtle">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Late Days</th>
                  <th className="px-4 py-2.5 font-medium text-right">Calculated Fine</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line font-mono tabular-nums">
                {LATE_DAY_EXAMPLES.map((days) => (
                  <tr key={days}>
                    <td className="px-4 py-2 text-ink-muted">
                      {days === 0 ? '0 days (On time)' : `${days} day${days === 1 ? '' : 's'}`}
                    </td>
                    <td
                      className={`px-4 py-2 text-right font-semibold ${
                        days === 0 || fineRate === 0 ? 'text-forest' : 'text-ink'
                      }`}
                    >
                      {formatInr(days * fineRate)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-md border border-line bg-surface p-6 space-y-4">
          <div className="flex items-center gap-2 text-ink">
            <Bell className="h-4 w-4 text-forest" aria-hidden="true" />
            <h2 className="font-display text-xl font-normal">Automated Reminders</h2>
          </div>
          <p className="text-sm text-ink-muted">
            When the admin runs the reminder scan, notifications are logged for students and admins at each milestone:
          </p>
          <div className="divide-y divide-line rounded-md border border-line text-xs">
            <div className="flex items-center justify-between gap-4 px-4 py-3">
              <span className="font-medium text-ink">3 days before due date</span>
              <span className="text-ink-muted">Return reminder to borrower</span>
            </div>
            <div className="flex items-center justify-between gap-4 px-4 py-3">
              <span className="font-medium text-ink">1 day before due date</span>
              <span className="text-amber-ink font-medium">Urgent return reminder</span>
            </div>
            <div className="flex items-center justify-between gap-4 px-4 py-3">
              <span className="font-medium text-ink">Past due date (Overdue)</span>
              <span className="text-crimson font-medium">Student &amp; admin overdue alert</span>
            </div>
            <div className="flex items-center justify-between gap-4 px-4 py-3">
              <span className="font-medium text-ink">Return verified</span>
              <span className="text-forest font-medium">Confirmation &amp; copy relisted</span>
            </div>
          </div>
        </section>
      </div>

      {/* Student Fine Records */}
      {currentUser && (
        <section className="mt-8 rounded-md border border-line bg-surface">
          <div className="flex items-center justify-between border-b border-line px-6 py-4">
            <div>
              <h2 className="font-display text-xl font-normal text-ink">My Fine Records</h2>
              <p className="mt-0.5 text-xs text-ink-muted">
                Track late days, amounts, and admin verification status for your account.
              </p>
            </div>
            <span className="font-mono text-xs tabular-nums text-ink-subtle">
              {fines.length} record{fines.length === 1 ? '' : 's'}
            </span>
          </div>

          {(fineMsg || fineErr) && (
            <div
              className={`border-b border-line px-6 py-2.5 text-xs font-medium ${
                fineErr ? 'bg-crimson/5 text-crimson' : 'bg-forest-soft text-forest'
              }`}
            >
              {fineErr || fineMsg}
            </div>
          )}

          {fines.length === 0 ? (
            <p className="px-6 py-10 text-center text-sm text-ink-muted">
              No late fines recorded for your account. Thanks for returning books on time!
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[740px] text-left text-xs">
                <thead className="border-b border-line bg-surface-muted font-mono uppercase text-[11px] text-ink-subtle">
                  <tr>
                    <th className="px-5 py-3 font-medium">Book / Tracking</th>
                    <th className="px-5 py-3 font-medium">Due Date</th>
                    <th className="px-5 py-3 font-medium">Late Days</th>
                    <th className="px-5 py-3 font-medium">Amount</th>
                    <th className="px-5 py-3 font-medium">Status</th>
                    <th className="px-5 py-3 font-medium text-right">Payment Ref</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {fines.map((f) => {
                    const draft = refDrafts[f.id] ?? f.paymentRef ?? '';
                    return (
                      <tr key={f.id}>
                        <td className="px-5 py-3">
                          <p className="font-semibold text-ink">{f.bookTitle}</p>
                          <p className="font-mono text-[11px] text-ink-subtle">{f.trackingCode}</p>
                        </td>
                        <td className="px-5 py-3 font-mono text-ink-muted">
                          {formatShortDate(f.dueDate)}
                        </td>
                        <td className="px-5 py-3 font-mono text-crimson tabular-nums">
                          {f.lateDays}d (₹{f.ratePerDay}/d)
                        </td>
                        <td className="px-5 py-3 font-mono font-semibold text-ink tabular-nums">
                          {formatInr(f.amountInr)}
                        </td>
                        <td className="px-5 py-3 font-mono text-[11px] uppercase">
                          <span
                            className={
                              f.paymentStatus === 'verified' || f.paymentStatus === 'waived'
                                ? 'text-forest font-semibold'
                                : f.paymentStatus === 'marked_paid'
                                ? 'text-amber-ink font-semibold'
                                : 'text-crimson font-semibold'
                            }
                          >
                            {f.paymentStatus.replace('_', ' ')}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-right">
                          {f.paymentStatus === 'pending' ? (
                            <div className="inline-flex items-center gap-1.5">
                              <input
                                type="text"
                                value={draft}
                                onChange={(e) =>
                                  setRefDrafts((prev) => ({
                                    ...prev,
                                    [f.id]: e.target.value,
                                  }))
                                }
                                placeholder="UPI / receipt ref"
                                aria-label={`Payment reference for ${f.trackingCode}`}
                                className="h-8 w-36 rounded-md border border-line bg-surface px-2 font-mono text-[11px] text-ink focus:border-forest focus:outline-none"
                              />
                              <button
                                type="button"
                                disabled={submittingId === f.id}
                                onClick={async () => {
                                  setFineErr(null);
                                  setFineMsg(null);
                                  if (draft.trim().length < 4) {
                                    setFineErr('Enter at least 4 characters for your UPI/receipt reference.');
                                    return;
                                  }
                                  setSubmittingId(f.id);
                                  try {
                                    await onMarkFinePaid(f.id, draft.trim());
                                    setFineMsg(`Submitted payment reference for ${f.trackingCode}. Awaiting admin verification.`);
                                  } catch (err) {
                                    setFineErr(
                                      err instanceof Error ? err.message : 'Unable to submit payment reference.'
                                    );
                                  } finally {
                                    setSubmittingId(null);
                                  }
                                }}
                                className="h-8 rounded-md bg-forest px-2.5 text-[11px] font-medium text-white cursor-pointer hover:bg-forest-hover disabled:opacity-50 whitespace-nowrap"
                              >
                                {submittingId === f.id ? 'Saving…' : 'Mark paid'}
                              </button>
                            </div>
                          ) : (
                            <span className="font-mono text-[11px] text-ink-subtle">
                              {f.paymentRef || '—'}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
