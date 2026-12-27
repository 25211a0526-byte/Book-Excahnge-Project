import { FormEvent, useState } from 'react';
import { Bookmark, CheckCircle2, LogOut, MailWarning, Pencil, Shield, Star, Trash2 } from 'lucide-react';
import { Book, DeliveryOrder, FineRecord, StudyStage, UserProfile } from '../types';
import {
  DEPARTMENTS,
  formatShortDate,
  STUDY_SEMESTERS,
  STUDY_STAGE_LABELS,
  STUDY_STAGE_OPTIONS,
} from '../utils/storage';
import { BookCover } from './BookCover';

interface MyShelfViewProps {
  profile: UserProfile | null;
  books: Book[];
  orders: DeliveryOrder[];
  fines?: FineRecord[];
  onRequireAuth: (message: string) => void;
  onOpenVerifyEmail: () => void;
  onOpenAdmin?: () => void;
  onUpdateProfile: (payload: {
    name: string;
    rollNumber?: string;
    department: string;
    year: string;
    studyStage: StudyStage;
    neighborhood: string;
    city: string;
    bio: string;
    defaultAddress: string;
    phone: string;
  }) => Promise<void>;
  onLogout: () => Promise<void>;
  onPostBook: () => void;
  onSelectBook: (book: Book) => void;
  onToggleSaveBook: (bookId: string) => Promise<void>;
  onEditBook: (book: Book) => void;
  onTogglePause: (bookId: string) => void;
  onDeleteBook: (bookId: string) => void;
}

export function MyShelfView({
  profile,
  books,
  orders,
  fines = [],
  onRequireAuth,
  onOpenVerifyEmail,
  onOpenAdmin,
  onUpdateProfile,
  onLogout,
  onPostBook,
  onSelectBook,
  onToggleSaveBook,
  onEditBook,
  onTogglePause,
  onDeleteBook,
}: MyShelfViewProps) {
  const [shelfTab, setShelfTab] = useState<'listings' | 'saved'>('listings');
  const [editingProfile, setEditingProfile] = useState(false);
  const [draft, setDraft] = useState({
    name: profile?.name ?? '',
    department: profile?.department ?? DEPARTMENTS[0],
    year: profile?.year ?? STUDY_SEMESTERS[1],
    studyStage: (profile?.studyStage ?? 'undergrad_19_21') as StudyStage,
    neighborhood: profile?.neighborhood ?? '',
    city: profile?.city ?? '',
    bio: profile?.bio ?? '',
    defaultAddress: profile?.defaultAddress ?? '',
    phone: profile?.phone ?? '',
  });
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  if (!profile) {
    return (
      <div className="mx-auto max-w-[1200px] px-6 py-10 lg:py-12">
        <div className="border-b border-line pb-6">
          <h1 className="font-display text-3xl font-normal tracking-[-0.02em] text-ink">
            My Shelf
          </h1>
          <p className="mt-1.5 text-sm text-ink-muted">
            Sign in with your student account to give books, manage your listings, and
            track copies lent to other students.
          </p>
        </div>

        <div className="my-12 rounded-lg border border-line bg-surface px-6 py-16 text-center">
          <h2 className="font-display text-xl text-ink">
            No student signed in yet
          </h2>
          <p className="mt-2 text-sm text-ink-muted">
            Create a free account with your email and password to post academic and
            non-academic books.
          </p>
          <button
            type="button"
            onClick={() => onRequireAuth('Sign in or create an account to open your shelf.')}
            className="mt-6 rounded-md bg-forest px-5 py-2.5 text-sm font-medium text-white cursor-pointer hover:bg-forest-hover"
          >
            Sign in or create account
          </button>
        </div>
      </div>
    );
  }

  const myBooks = books.filter((b) => b.ownerId === profile.id);
  const savedBooks = books.filter((b) => (profile.savedBookIds ?? []).includes(b.id));
  const availableCount = myBooks.filter((b) => b.status === 'available').length;
  const outOnLoanCount = myBooks.filter((b) => b.status === 'on_loan').length;

  const openEdit = () => {
    setDraft({
      name: profile.name,
      department: profile.department,
      year: profile.year,
      studyStage: profile.studyStage ?? 'undergrad_19_21',
      neighborhood: profile.neighborhood,
      city: profile.city,
      bio: profile.bio,
      defaultAddress: profile.defaultAddress,
      phone: profile.phone,
    });
    setEditingProfile(true);
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    await onUpdateProfile(draft);
    setEditingProfile(false);
  };

  return (
    <div className="mx-auto max-w-[1200px] px-6 py-10 lg:py-12">
      <div className="flex flex-col gap-6 border-b border-line pb-8 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-display text-3xl font-normal tracking-[-0.02em] text-ink">
            My Shelf
          </h1>
          <p className="mt-1.5 text-sm text-ink-muted">
            {profile.name}
            {profile.rollNumber && (
              <>
                <span className="mx-2" aria-hidden="true">·</span>
                <span className="font-mono text-xs text-ink">{profile.rollNumber}</span>
              </>
            )}
            <span className="mx-2" aria-hidden="true">
              ·
            </span>
            {profile.department} ({profile.year})
            <span className="mx-2" aria-hidden="true">
              ·
            </span>
            {STUDY_STAGE_LABELS[profile.studyStage]}
            <span className="mx-2" aria-hidden="true">
              ·
            </span>
            {profile.neighborhood}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-3 text-xs">
            {profile.emailVerified ? (
              <span className="inline-flex items-center gap-1 font-medium text-forest">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Verified ({profile.email})
              </span>
            ) : (
              <button
                type="button"
                onClick={onOpenVerifyEmail}
                className="inline-flex items-center gap-1 font-medium text-amber-ink hover:underline cursor-pointer"
              >
                <MailWarning className="h-3.5 w-3.5" />
                Verify college email ({profile.email})
              </button>
            )}
            {fines.some((f) => f.paymentStatus === 'pending') && (
              <span className="font-mono text-crimson font-medium">
                Pending late fine(s): ₹
                {fines
                  .filter((f) => f.paymentStatus === 'pending')
                  .reduce((sum, f) => sum + f.amountInr, 0)}
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {profile.role === 'admin' && onOpenAdmin && (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="inline-flex items-center gap-1.5 rounded-md border border-forest bg-forest-soft px-3.5 py-2 text-xs font-medium text-forest cursor-pointer whitespace-nowrap"
            >
              <Shield className="h-3.5 w-3.5" />
              Admin Console
            </button>
          )}
          <button
            type="button"
            onClick={() => (editingProfile ? setEditingProfile(false) : openEdit())}
            className="rounded-md border border-line-strong bg-surface px-4 py-2 text-xs font-medium text-ink cursor-pointer hover:bg-surface-muted whitespace-nowrap"
          >
            {editingProfile ? 'Close profile' : 'Edit profile'}
          </button>
          <button
            type="button"
            onClick={onPostBook}
            className="rounded-md bg-forest px-4 py-2 text-xs font-medium text-white cursor-pointer hover:bg-forest-hover whitespace-nowrap"
          >
            Give a Book
          </button>
          <button
            type="button"
            onClick={() => void onLogout()}
            className="inline-flex items-center gap-1.5 rounded-md border border-line px-3.5 py-2 text-xs font-medium text-ink-muted cursor-pointer hover:text-ink hover:bg-surface-muted whitespace-nowrap"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            Sign out
          </button>
        </div>
      </div>

      {editingProfile && (
        <form
          onSubmit={handleSaveProfile}
          className="mt-6 grid grid-cols-1 gap-4 rounded-lg border border-line bg-surface p-6 sm:grid-cols-2 lg:grid-cols-3"
        >
          <div>
            <label
              htmlFor="profile-name"
              className="mb-1 block text-xs font-medium text-ink"
            >
              Full name
            </label>
            <input
              id="profile-name"
              type="text"
              value={draft.name}
              onChange={(e) => setDraft((p) => ({ ...p, name: e.target.value }))}
              className="h-10 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink focus:border-forest"
            />
          </div>
          <div>
            <label
              htmlFor="profile-dept"
              className="mb-1 block text-xs font-medium text-ink"
            >
              Department
            </label>
            <select
              id="profile-dept"
              value={draft.department}
              onChange={(e) =>
                setDraft((p) => ({ ...p, department: e.target.value }))
              }
              className="h-10 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink focus:border-forest"
            >
              {DEPARTMENTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              htmlFor="profile-year"
              className="mb-1 block text-xs font-medium text-ink"
            >
              Semester / level
            </label>
            <select
              id="profile-year"
              value={draft.year}
              onChange={(e) => setDraft((p) => ({ ...p, year: e.target.value }))}
              className="h-10 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink focus:border-forest"
            >
              {STUDY_SEMESTERS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              htmlFor="profile-stage"
              className="mb-1 block text-xs font-medium text-ink"
            >
              Age / study stage
            </label>
            <select
              id="profile-stage"
              value={draft.studyStage}
              onChange={(e) =>
                setDraft((p) => ({ ...p, studyStage: e.target.value as StudyStage }))
              }
              className="h-10 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink focus:border-forest"
            >
              {STUDY_STAGE_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              htmlFor="profile-neighborhood"
              className="mb-1 block text-xs font-medium text-ink"
            >
              Hostel / area
            </label>
            <input
              id="profile-neighborhood"
              type="text"
              value={draft.neighborhood}
              onChange={(e) =>
                setDraft((p) => ({ ...p, neighborhood: e.target.value }))
              }
              className="h-10 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink focus:border-forest"
            />
          </div>
          <div>
            <label
              htmlFor="profile-city"
              className="mb-1 block text-xs font-medium text-ink"
            >
              City
            </label>
            <input
              id="profile-city"
              type="text"
              value={draft.city}
              onChange={(e) => setDraft((p) => ({ ...p, city: e.target.value }))}
              className="h-10 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink focus:border-forest"
            />
          </div>
          <div>
            <label
              htmlFor="profile-phone"
              className="mb-1 block text-xs font-medium text-ink"
            >
              Phone number
            </label>
            <input
              id="profile-phone"
              type="tel"
              value={draft.phone}
              onChange={(e) => setDraft((p) => ({ ...p, phone: e.target.value }))}
              className="h-10 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink focus:border-forest"
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <label
              htmlFor="profile-address"
              className="mb-1 block text-xs font-medium text-ink"
            >
              Default delivery &amp; return address
            </label>
            <input
              id="profile-address"
              type="text"
              value={draft.defaultAddress}
              onChange={(e) =>
                setDraft((p) => ({ ...p, defaultAddress: e.target.value }))
              }
              className="h-10 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink focus:border-forest"
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <label
              htmlFor="profile-bio"
              className="mb-1 block text-xs font-medium text-ink"
            >
              Short bio (shown to other students)
            </label>
            <input
              id="profile-bio"
              type="text"
              value={draft.bio}
              onChange={(e) => setDraft((p) => ({ ...p, bio: e.target.value }))}
              className="h-10 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink focus:border-forest"
            />
          </div>
          <div className="flex justify-end gap-2.5 sm:col-span-2 lg:col-span-3">
            <button
              type="button"
              onClick={() => setEditingProfile(false)}
              className="rounded-md border border-line-strong px-4 py-2 text-xs font-medium text-ink cursor-pointer hover:bg-surface-muted"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-md bg-forest px-4 py-2 text-xs font-medium text-white cursor-pointer hover:bg-forest-hover"
            >
              Save profile
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-2 gap-6 border-b border-line py-5 sm:grid-cols-4">
        <div>
          <p className="font-mono text-xl font-medium tabular-nums text-ink">
            {myBooks.length}
          </p>
          <p className="text-xs text-ink-muted">Books posted</p>
        </div>
        <div>
          <p className="font-mono text-xl font-medium tabular-nums text-forest">
            {availableCount}
          </p>
          <p className="text-xs text-ink-muted">Available to give</p>
        </div>
        <div>
          <p className="font-mono text-xl font-medium tabular-nums text-ink">
            {outOnLoanCount}
          </p>
          <p className="text-xs text-ink-muted">Out with students</p>
        </div>
        <div>
          <p className="inline-flex items-center gap-1 font-mono text-xl font-medium tabular-nums text-ink">
            {profile.ratingCount > 0 ? (
              <>
                <Star className="h-4 w-4 fill-amber-ink text-amber-ink" aria-hidden="true" />
                {profile.ratingAvg.toFixed(1)}
              </>
            ) : (
              '—'
            )}
          </p>
          <p className="text-xs text-ink-muted">
            {profile.completedReturns > 0
              ? `${profile.onTimeReturns}/${profile.completedReturns} on-time returns`
              : 'Reliability score'}
          </p>
        </div>
      </div>

      {/* Listings / Saved Books Segmented Tab */}
      <div className="mt-6 flex items-center justify-between gap-4">
        <div
          role="tablist"
          aria-label="Shelf view"
          className="inline-flex items-center gap-1 rounded-lg bg-surface-muted p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={shelfTab === 'listings'}
            onClick={() => setShelfTab('listings')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
              shelfTab === 'listings'
                ? 'bg-surface text-ink shadow-xs'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            My Listings ({myBooks.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={shelfTab === 'saved'}
            onClick={() => setShelfTab('saved')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
              shelfTab === 'saved'
                ? 'bg-surface text-ink shadow-xs'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            Saved Books ({savedBooks.length})
          </button>
        </div>
      </div>

      {shelfTab === 'saved' ? (
        savedBooks.length === 0 ? (
          <div className="my-8 rounded-lg border border-line bg-surface px-6 py-16 text-center">
            <Bookmark className="mx-auto h-5 w-5 text-ink-subtle" aria-hidden="true" />
            <h2 className="mt-3 font-display text-xl text-ink">
              No saved books yet
            </h2>
            <p className="mt-2 text-sm text-ink-muted">
              Bookmark textbooks or novels while browsing Explore to keep a reading list here.
            </p>
          </div>
        ) : (
          <div className="mt-6 divide-y divide-line rounded-lg border border-line bg-surface">
            {savedBooks.map((book) => (
              <div
                key={book.id}
                className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between"
              >
                <button
                  type="button"
                  onClick={() => onSelectBook(book)}
                  className="flex items-start gap-4 text-left cursor-pointer group"
                >
                  <div className="w-[56px] shrink-0 overflow-hidden rounded-sm border border-line">
                    <BookCover
                      title={book.title}
                      author={book.author}
                      coverImage={book.coverImage}
                      clothTheme={book.clothTheme}
                      compact
                    />
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs text-ink-muted">
                      {book.category === 'academic' ? 'Academic' : 'Non-Academic'} ·{' '}
                      {book.genre} ·{' '}
                      <span
                        className={
                          book.status === 'available'
                            ? 'font-medium text-forest'
                            : 'text-amber-ink'
                        }
                      >
                        {book.status === 'available' ? 'Available' : 'On loan'}
                      </span>
                    </p>
                    <h2 className="font-display text-lg font-normal text-ink group-hover:text-forest">
                      {book.title}
                    </h2>
                    <p className="text-xs text-ink-muted">
                      {book.author} · {book.ownerName} ({book.ownerNeighborhood})
                    </p>
                  </div>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectBook(book)}
                    className="rounded-md bg-forest px-3.5 py-1.5 text-xs font-medium text-white cursor-pointer hover:bg-forest-hover whitespace-nowrap"
                  >
                    View details
                  </button>
                  <button
                    type="button"
                    onClick={() => void onToggleSaveBook(book.id)}
                    className="rounded-md border border-line px-3 py-1.5 text-xs font-medium text-ink-muted hover:text-crimson cursor-pointer whitespace-nowrap"
                  >
                    Unsave
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : myBooks.length === 0 ? (
        <div className="my-8 rounded-lg border border-line bg-surface px-6 py-16 text-center">
          <h2 className="font-display text-xl text-ink">Your shelf is empty</h2>
          <p className="mt-2 text-sm text-ink-muted">
            Post an academic textbook or non-academic book so other students can take or
            swap it for ₹0 (+ ₹5/10 km delivery).
          </p>
          <button
            type="button"
            onClick={onPostBook}
            className="mt-6 rounded-md bg-forest px-4 py-2 text-sm font-medium text-white cursor-pointer hover:bg-forest-hover"
          >
            Give your first book
          </button>
        </div>
      ) : (
        <div className="mt-6 divide-y divide-line rounded-lg border border-line bg-surface">
          {myBooks.map((book) => {
            const activeOrder = orders.find(
              (o) => o.bookId === book.id && o.stage !== 'returned'
            );

            const statusLabel =
              book.status === 'available'
                ? 'Available'
                : book.status === 'on_loan'
                ? 'Out on loan'
                : book.status === 'reserved'
                ? 'Reserved'
                : 'Paused';

            const statusColor =
              book.status === 'available'
                ? 'text-forest'
                : book.status === 'paused'
                ? 'text-ink-subtle'
                : 'text-amber-ink';

            return (
              <div
                key={book.id}
                className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-4">
                  <div className="w-[64px] shrink-0 overflow-hidden rounded-sm border border-line">
                    <BookCover
                      title={book.title}
                      author={book.author}
                      coverImage={book.coverImage}
                      clothTheme={book.clothTheme}
                      compact
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 text-xs">
                      <span className={`font-medium ${statusColor}`}>
                        {statusLabel}
                      </span>
                      <span className="text-ink-subtle" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-ink-muted">
                        {book.category === 'academic'
                          ? `Academic${book.semester ? ` (${book.semester})` : ''}`
                          : 'Non-Academic'}
                      </span>
                      <span className="text-ink-subtle" aria-hidden="true">
                        ·
                      </span>
                      <span className="font-mono tabular-nums text-ink-muted">
                        {book.returnDays}d return
                      </span>
                      {book.approvalStatus === 'pending' && (
                        <>
                          <span className="text-ink-subtle" aria-hidden="true">·</span>
                          <span className="font-medium text-amber-ink">
                            Pending admin approval
                          </span>
                        </>
                      )}
                      {book.approvalStatus === 'rejected' && (
                        <>
                          <span className="text-ink-subtle" aria-hidden="true">·</span>
                          <span className="font-medium text-crimson">
                            Rejected{book.rejectionReason ? `: ${book.rejectionReason}` : ''}
                          </span>
                        </>
                      )}
                    </div>
                    <h2 className="font-display text-lg font-normal text-ink">
                      {book.title}
                    </h2>
                    <p className="text-xs text-ink-muted">{book.author}</p>
                    {activeOrder && (
                      <p className="pt-0.5 text-xs text-ink-muted">
                        With {activeOrder.counterpartyName}
                        <span className="mx-1.5" aria-hidden="true">
                          ·
                        </span>
                        Due{' '}
                        <span className="font-mono tabular-nums text-ink">
                          {formatShortDate(activeOrder.dueDate)}
                        </span>
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {(book.status === 'available' || book.status === 'paused') && (
                    <button
                      type="button"
                      onClick={() => onTogglePause(book.id)}
                      className="rounded-md border border-line-strong px-3 py-1.5 text-xs font-medium text-ink cursor-pointer hover:bg-surface-muted whitespace-nowrap"
                    >
                      {book.status === 'paused' ? 'Make available' : 'Pause listing'}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onEditBook(book)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-line-strong px-3 py-1.5 text-xs font-medium text-ink cursor-pointer hover:bg-surface-muted whitespace-nowrap"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    Edit
                  </button>

                  {confirmDeleteId === book.id ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteBook(book.id);
                          setConfirmDeleteId(null);
                        }}
                        className="rounded-md bg-crimson px-3 py-1.5 text-xs font-medium text-white cursor-pointer whitespace-nowrap"
                      >
                        Confirm remove
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded-md px-2 py-1.5 text-xs text-ink-muted hover:text-ink cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(book.id)}
                      disabled={book.status === 'on_loan'}
                      title={
                        book.status === 'on_loan'
                          ? 'Verify return before removing this copy'
                          : 'Remove listing'
                      }
                      className="inline-flex items-center gap-1.5 rounded-md border border-line px-3 py-1.5 text-xs font-medium text-ink-muted hover:border-crimson hover:text-crimson disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer whitespace-nowrap"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Remove
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
