import { useMemo, useState } from 'react';
import { ArrowRight, Bookmark, Search, Star, X } from 'lucide-react';
import {
  Book,
  BookCategory,
  BookCategoryRecord,
  BookCondition,
  StudyStage,
  UserProfile,
  WantedBook,
} from '../types';
import {
  ACADEMIC_GENRES,
  BOOK_CONDITIONS,
  BOOK_GENRES,
  HERO_IMAGE_PATH,
  NON_ACADEMIC_GENRES,
  STUDY_SEMESTERS,
  STUDY_STAGE_LABELS,
  STUDY_STAGE_OPTIONS,
} from '../utils/storage';
import { BookCover } from './BookCover';
import WantedBoard from './WantedBoard';

interface ExploreViewProps {
  books: Book[];
  categories?: BookCategoryRecord[];
  wantedBooks: WantedBook[];
  currentUser: UserProfile | null;
  currentUserId?: string;
  savedBookIds: string[];
  pendingIncomingRequestsCount: number;
  pendingConnectionsCount: number;
  dueSoonOrdersCount: number;
  onSelectBook: (book: Book) => void;
  onToggleSaveBook: (bookId: string) => Promise<void>;
  onPostBook: () => void;
  onRequireAuth: () => void;
  onCreateWanted: (payload: Record<string, unknown>) => Promise<void>;
  onDeleteWanted: (id: string) => Promise<void>;
  onOfferWanted: (id: string, note: string) => Promise<void>;
  onGoToStudents: () => void;
  onGoToExchanges: () => void;
  onGoToDeliveries: () => void;
  activeDeliveriesCount: number;
}

type CategoryFilter = 'all' | BookCategory;
type ModeFilter = 'all' | 'available' | 'exchange' | 'borrow' | 'donate';
type SortKey = 'newest' | 'title' | 'return_days';

export function ExploreView({
  books,
  categories,
  wantedBooks,
  currentUser,
  currentUserId,
  savedBookIds,
  pendingIncomingRequestsCount,
  pendingConnectionsCount,
  dueSoonOrdersCount,
  onSelectBook,
  onToggleSaveBook,
  onPostBook,
  onRequireAuth,
  onCreateWanted,
  onDeleteWanted,
  onOfferWanted,
  onGoToStudents,
  onGoToExchanges,
  onGoToDeliveries,
  activeDeliveriesCount,
}: ExploreViewProps) {
  const [boardTab, setBoardTab] = useState<'available' | 'wanted'>('available');
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [stageFilter, setStageFilter] = useState<'all' | StudyStage>('all');
  const [modeFilter, setModeFilter] = useState<ModeFilter>('all');
  const [genreFilter, setGenreFilter] = useState('All');
  const [semesterFilter, setSemesterFilter] = useState('All');
  const [conditionFilter, setConditionFilter] = useState<BookCondition | 'All'>('All');
  const [sortKey, setSortKey] = useState<SortKey>('newest');
  const [heroImageFailed, setHeroImageFailed] = useState(false);

  const genreOptions = useMemo(() => {
    if (categories && categories.length > 0) {
      const dynamic = categories
        .filter((c) => categoryFilter === 'all' || c.group === categoryFilter)
        .map((c) => c.name);
      if (dynamic.length > 0) return dynamic;
    }
    return categoryFilter === 'academic'
      ? ACADEMIC_GENRES
      : categoryFilter === 'non_academic'
      ? NON_ACADEMIC_GENRES
      : BOOK_GENRES;
  }, [categories, categoryFilter]);

  const visibleBooks = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = books.filter((book) => {
      if (book.status === 'paused') return false;
      if (categoryFilter !== 'all' && book.category !== categoryFilter) {
        return false;
      }
      if (stageFilter !== 'all' && book.studyStage !== stageFilter) {
        return false;
      }
      if (modeFilter === 'available' && book.status !== 'available') return false;
      if (
        modeFilter === 'exchange' &&
        book.mode !== 'exchange' &&
        book.mode !== 'both'
      ) {
        return false;
      }
      if (
        modeFilter === 'borrow' &&
        book.mode !== 'borrow' &&
        book.mode !== 'both'
      ) {
        return false;
      }
      if (modeFilter === 'donate' && book.mode !== 'donate') {
        return false;
      }
      if (genreFilter !== 'All' && book.genre !== genreFilter) return false;
      if (
        categoryFilter === 'academic' &&
        semesterFilter !== 'All' &&
        book.semester !== semesterFilter
      ) {
        return false;
      }
      if (conditionFilter !== 'All' && book.condition !== conditionFilter) {
        return false;
      }
      if (!q) return true;
      return (
        book.title.toLowerCase().includes(q) ||
        book.author.toLowerCase().includes(q) ||
        book.genre.toLowerCase().includes(q) ||
        (book.courseCode ?? '').toLowerCase().includes(q) ||
        (book.semester ?? '').toLowerCase().includes(q) ||
        book.ownerName.toLowerCase().includes(q) ||
        book.ownerDepartment.toLowerCase().includes(q) ||
        book.ownerNeighborhood.toLowerCase().includes(q) ||
        book.isbn.toLowerCase().includes(q)
      );
    });

    return [...filtered].sort((a, b) => {
      if (sortKey === 'title') return a.title.localeCompare(b.title);
      if (sortKey === 'return_days') return b.returnDays - a.returnDays;
      return new Date(b.postedAt).getTime() - new Date(a.postedAt).getTime();
    });
  }, [
    books,
    query,
    categoryFilter,
    stageFilter,
    modeFilter,
    genreFilter,
    semesterFilter,
    conditionFilter,
    sortKey,
  ]);

  const academicCount = books.filter(
    (b) => b.status !== 'paused' && b.category === 'academic'
  ).length;
  const nonAcademicCount = books.filter(
    (b) => b.status !== 'paused' && b.category === 'non_academic'
  ).length;
  const hasAlerts =
    Boolean(currentUser) &&
    (pendingIncomingRequestsCount > 0 ||
      pendingConnectionsCount > 0 ||
      dueSoonOrdersCount > 0);
  const hasFilters =
    query.trim() !== '' ||
    categoryFilter !== 'all' ||
    stageFilter !== 'all' ||
    modeFilter !== 'all' ||
    genreFilter !== 'All' ||
    semesterFilter !== 'All' ||
    conditionFilter !== 'All';

  const resetAll = () => {
    setQuery('');
    setCategoryFilter('all');
    setStageFilter('all');
    setModeFilter('all');
    setGenreFilter('All');
    setSemesterFilter('All');
    setConditionFilter('All');
  };

  const scrollToCatalog = (cat?: CategoryFilter) => {
    if (cat) {
      setCategoryFilter(cat);
      setGenreFilter('All');
    }
    const el = document.getElementById('catalog');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div>
      {/* Editorial Split Hero */}
      <section className="mx-auto max-w-[1200px] px-6 pt-10 pb-12 lg:pt-14 lg:pb-16">
        <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="flex flex-col justify-between lg:col-span-6">
            <div className="space-y-6">
              <p className="text-xs font-medium tracking-[0.04em] text-ink-muted">
                Student Book Exchange · ₹0 Book Cost · ₹5 / 10 km Delivery
              </p>
              <h1 className="font-display text-[clamp(2.3rem,4.1vw,3.55rem)] leading-[1.08] font-normal tracking-[-0.025em] text-ink">
                Give and take study books with zero rental fees.
              </h1>
              <p className="max-w-[54ch] text-[15px] leading-[1.65] text-ink-muted">
                Connect with students sharing academic textbooks, exam prep guides, and
                non-academic reads. Books are free to borrow or swap—you only pay{' '}
                <strong className="font-semibold text-ink">₹5 per 10 km</strong> for
                delivery, with live location tracing and scheduled returns.
              </p>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => scrollToCatalog('all')}
                className="inline-flex items-center gap-2 rounded-md bg-forest px-5 py-2.5 text-sm font-medium text-white cursor-pointer transition-colors duration-150 hover:bg-forest-hover whitespace-nowrap shrink-0"
              >
                Take a book
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onPostBook}
                className="inline-flex items-center gap-2 rounded-md border border-line-strong bg-surface px-5 py-2.5 text-sm font-medium text-ink cursor-pointer transition-colors duration-150 hover:bg-surface-muted whitespace-nowrap shrink-0"
              >
                Give a book
              </button>
              <button
                type="button"
                onClick={onGoToStudents}
                className="px-2 py-2.5 text-sm font-medium text-forest hover:underline cursor-pointer whitespace-nowrap shrink-0"
              >
                Connect with students
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-full min-h-[280px] overflow-hidden rounded-lg border border-line bg-surface-muted">
              {!heroImageFailed ? (
                <img
                  src={HERO_IMAGE_PATH}
                  alt="Neatly stacked linen hardcover books beside a tied kraft paper delivery parcel"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImageFailed(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full min-h-[280px] items-center justify-center p-10 text-center text-sm text-ink-muted">
                  Academic and non-academic student books ready for delivery and return.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Quiet 4-Column Strip */}
        <div className="mt-12 grid grid-cols-2 gap-6 border-t border-b border-line py-5 sm:grid-cols-4">
          <button
            type="button"
            onClick={() => scrollToCatalog('academic')}
            className="group text-left cursor-pointer"
          >
            <p className="font-mono text-xl font-medium tabular-nums text-ink group-hover:text-forest">
              {academicCount}
            </p>
            <p className="mt-0.5 text-xs text-ink-muted">Academic study books</p>
          </button>
          <button
            type="button"
            onClick={() => scrollToCatalog('non_academic')}
            className="group text-left cursor-pointer"
          >
            <p className="font-mono text-xl font-medium tabular-nums text-ink group-hover:text-forest">
              {nonAcademicCount}
            </p>
            <p className="mt-0.5 text-xs text-ink-muted">Non-academic reads</p>
          </button>
          <div>
            <p className="font-mono text-xl font-medium tabular-nums text-forest">
              ₹5 / 10 km
            </p>
            <p className="mt-0.5 text-xs text-ink-muted">Only delivery cost (₹0 book)</p>
          </div>
          <button
            type="button"
            onClick={onGoToDeliveries}
            className="group text-left cursor-pointer"
          >
            <p className="font-mono text-xl font-medium tabular-nums text-ink group-hover:text-forest">
              {activeDeliveriesCount}
            </p>
            <p className="mt-0.5 text-xs text-ink-muted">Live tracked deliveries</p>
          </button>
        </div>
        {/* Action Alerts strip (only when signed in with actionable items) */}
        {hasAlerts && (
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 rounded-md border border-line bg-surface px-4 py-3 text-xs">
            <span className="font-semibold uppercase tracking-[0.06em] text-ink-subtle">
              Needs attention
            </span>
            {pendingIncomingRequestsCount > 0 && (
              <button
                type="button"
                onClick={onGoToExchanges}
                className="font-medium text-forest hover:underline cursor-pointer"
              >
                {pendingIncomingRequestsCount}{' '}
                {pendingIncomingRequestsCount === 1
                  ? 'incoming book request'
                  : 'incoming book requests'}
              </button>
            )}
            {pendingConnectionsCount > 0 && (
              <button
                type="button"
                onClick={onGoToStudents}
                className="font-medium text-forest hover:underline cursor-pointer"
              >
                {pendingConnectionsCount}{' '}
                {pendingConnectionsCount === 1
                  ? 'student connection request'
                  : 'student connection requests'}
              </button>
            )}
            {dueSoonOrdersCount > 0 && (
              <button
                type="button"
                onClick={onGoToDeliveries}
                className="font-medium text-amber-ink hover:underline cursor-pointer"
              >
                {dueSoonOrdersCount}{' '}
                {dueSoonOrdersCount === 1
                  ? 'book due soon / overdue'
                  : 'books due soon / overdue'}
              </button>
            )}
          </div>
        )}
      </section>

      {/* Catalog Search, Available / Wanted Toggle & Filters */}
      <section id="catalog" className="mx-auto max-w-[1200px] px-6 py-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-line pb-4">
          <div
            role="tablist"
            aria-label="Browse board"
            className="inline-flex items-center gap-1 rounded-lg bg-surface-muted p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={boardTab === 'available'}
              onClick={() => setBoardTab('available')}
              className={`rounded-md px-4 py-1.5 text-sm font-medium whitespace-nowrap cursor-pointer transition-colors ${
                boardTab === 'available'
                  ? 'bg-surface text-ink shadow-xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Available Books ({books.filter((b) => b.status !== 'paused').length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={boardTab === 'wanted'}
              onClick={() => setBoardTab('wanted')}
              className={`rounded-md px-4 py-1.5 text-sm font-medium whitespace-nowrap cursor-pointer transition-colors ${
                boardTab === 'wanted'
                  ? 'bg-surface text-ink shadow-xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Wanted Board ({wantedBooks.length})
            </button>
          </div>
          <p className="text-xs text-ink-muted">
            Built for students aged 16–25 · Filter by school, undergrad, or postgrad stage
          </p>
        </div>

        {boardTab === 'wanted' ? (
          <WantedBoard
            wantedBooks={wantedBooks}
            currentUser={currentUser}
            onRequireAuth={onRequireAuth}
            onCreateWanted={onCreateWanted}
            onDeleteWanted={onDeleteWanted}
            onOfferWanted={onOfferWanted}
          />
        ) : (
        <>
        <div className="flex flex-col gap-5 border-b border-line pb-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <h2 className="font-display text-2xl font-normal tracking-[-0.02em] text-ink">
                Take or Exchange Books
              </h2>
              <p className="mt-1 text-sm text-ink-muted">
                Showing{' '}
                <span className="font-mono tabular-nums text-ink">
                  {visibleBooks.length}
                </span>{' '}
                {visibleBooks.length === 1 ? 'listing' : 'listings'} · Direct campus
                handover is <span className="font-mono tabular-nums text-ink">₹0</span>.
              </p>
            </div>

            {/* Category Segmented Toggle */}
            <div className="flex flex-wrap items-center gap-2">
              <div
                role="group"
                aria-label="Book category"
                className="inline-flex items-center gap-1 rounded-lg bg-surface-muted p-1"
              >
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'academic', label: 'Academic' },
                    { id: 'non_academic', label: 'Non-Academic' },
                  ] as { id: CategoryFilter; label: string }[]
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setCategoryFilter(tab.id);
                      setGenreFilter('All');
                      if (tab.id !== 'academic') setSemesterFilter('All');
                    }}
                    className={`rounded-md px-3.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      categoryFilter === tab.id
                        ? 'bg-surface text-ink shadow-xs'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
            <div className="relative md:col-span-3">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-subtle"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Title, course code, student…"
                aria-label="Search books"
                className="h-10 w-full rounded-md border border-line bg-surface pl-10 pr-9 text-sm text-ink placeholder:text-ink-subtle focus:border-forest"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 p-1 text-ink-subtle hover:text-ink cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="md:col-span-2">
              <select
                value={stageFilter}
                onChange={(e) =>
                  setStageFilter(e.target.value as 'all' | StudyStage)
                }
                aria-label="Filter by study stage"
                className="h-10 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink focus:border-forest"
              >
                <option value="all">All stages (16–25)</option>
                {STUDY_STAGE_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.shortLabel}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <select
                value={genreFilter}
                onChange={(e) => setGenreFilter(e.target.value)}
                aria-label="Filter by subject"
                className="h-10 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink focus:border-forest"
              >
                <option value="All">All subjects</option>
                {genreOptions.map((genre) => (
                  <option key={genre} value={genre}>
                    {genre}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              {categoryFilter === 'academic' ? (
                <select
                  value={semesterFilter}
                  onChange={(e) => setSemesterFilter(e.target.value)}
                  aria-label="Filter by semester"
                  className="h-10 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink focus:border-forest"
                >
                  <option value="All">All semesters</option>
                  {STUDY_SEMESTERS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              ) : (
                <select
                  value={modeFilter}
                  onChange={(e) => setModeFilter(e.target.value as ModeFilter)}
                  aria-label="Filter by exchange mode"
                  className="h-10 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink focus:border-forest"
                >
                  <option value="all">All modes</option>
                  <option value="available">Available now</option>
                  <option value="exchange">1-for-1 swap</option>
                  <option value="borrow">Borrow &amp; return</option>
                  <option value="donate">Free donations</option>
                </select>
              )}
            </div>

            <div className="md:col-span-3 flex gap-2">
              <select
                value={conditionFilter}
                onChange={(e) =>
                  setConditionFilter(e.target.value as BookCondition | 'All')
                }
                aria-label="Filter by condition"
                className="h-10 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink focus:border-forest"
              >
                <option value="All">Any condition</option>
                {BOOK_CONDITIONS.map((condition) => (
                  <option key={condition} value={condition}>
                    {condition}
                  </option>
                ))}
              </select>

              <select
                value={sortKey}
                onChange={(e) => setSortKey(e.target.value as SortKey)}
                aria-label="Sort books"
                className="h-10 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink focus:border-forest"
              >
                <option value="newest">Newest</option>
                <option value="title">Title (A–Z)</option>
                <option value="return_days">Longest loan</option>
              </select>
            </div>
          </div>

          {hasFilters && (
            <div className="flex items-center justify-between text-xs text-ink-muted">
              <span>Filters active</span>
              <button
                type="button"
                onClick={resetAll}
                className="font-medium text-forest hover:underline cursor-pointer"
              >
                Reset all filters
              </button>
            </div>
          )}
        </div>

        {/* Book Grid */}
        {visibleBooks.length === 0 ? (
          <div className="my-16 rounded-lg border border-line bg-surface px-6 py-16 text-center">
            <h3 className="font-display text-xl text-ink">No matching books found</h3>
            <p className="mt-2 text-sm text-ink-muted">
              Try resetting your filters or post a book from your own shelf.
            </p>
            <div className="mt-6 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={resetAll}
                className="rounded-md border border-line-strong px-4 py-2 text-sm font-medium text-ink cursor-pointer hover:bg-surface-muted"
              >
                Clear filters
              </button>
              <button
                type="button"
                onClick={onPostBook}
                className="rounded-md bg-forest px-4 py-2 text-sm font-medium text-white cursor-pointer hover:bg-forest-hover"
              >
                Give a Book
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
            {visibleBooks.map((book) => {
              const isMine = currentUserId && book.ownerId === currentUserId;
              const isSaved = savedBookIds.includes(book.id);
              const categoryText =
                book.category === 'academic'
                  ? `Academic${book.semester ? ` · ${book.semester}` : ''}`
                  : 'Non-Academic';
              const availabilityLabel =
                book.status === 'available'
                  ? 'Available'
                  : book.status === 'reserved'
                  ? 'Reserved'
                  : 'On loan';

              return (
                <article
                  key={book.id}
                  onClick={() => onSelectBook(book)}
                  className="group flex h-full cursor-pointer flex-col transition-transform duration-200 ease-out hover:-translate-y-0.5"
                >
                  <div className="relative overflow-hidden rounded-md border border-line bg-surface">
                    <BookCover
                      title={book.title}
                      author={book.author}
                      coverImage={book.coverImage}
                      clothTheme={book.clothTheme}
                    />
                    <button
                      type="button"
                      aria-label={isSaved ? 'Remove bookmark' : 'Save book to reading list'}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (!currentUser) {
                          onRequireAuth();
                          return;
                        }
                        void onToggleSaveBook(book.id);
                      }}
                      className={`absolute top-3 right-3 inline-flex h-8 w-8 items-center justify-center rounded-md border bg-surface/95 backdrop-blur-xs transition-colors cursor-pointer ${
                        isSaved
                          ? 'border-forest text-forest'
                          : 'border-line text-ink-muted hover:text-ink'
                      }`}
                    >
                      <Bookmark
                        className={`h-3.5 w-3.5 ${isSaved ? 'fill-forest' : ''}`}
                        aria-hidden="true"
                      />
                    </button>
                  </div>

                  <div className="mt-4 flex flex-1 flex-col">
                    <div className="flex items-center justify-between gap-3 text-xs text-ink-muted">
                      <span className="truncate">{categoryText}</span>
                      <span
                        className={`shrink-0 font-medium ${
                          book.status === 'available'
                            ? 'text-forest'
                            : 'text-amber-ink'
                        }`}
                      >
                        {availabilityLabel}
                      </span>
                    </div>

                    <h3 className="mt-1.5 font-display text-[19px] leading-[1.25] font-normal text-ink group-hover:text-forest transition-colors">
                      {book.title}
                    </h3>
                    <p className="mt-0.5 text-sm text-ink-muted">
                      {book.author}
                      {book.courseCode ? (
                        <span className="ml-2 font-mono text-xs text-ink-subtle">
                          {book.courseCode}
                        </span>
                      ) : null}
                    </p>

                    <div className="mt-2 text-[11px] text-ink-subtle">
                      {STUDY_STAGE_LABELS[book.studyStage]}
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 pb-4 text-xs text-ink-subtle">
                      <span>{book.genre}</span>
                      <span aria-hidden="true">·</span>
                      <span>{book.condition}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums text-ink">
                        {book.mode === 'donate' ? 'Donation ₹0' : '₹0 book'}
                      </span>
                    </div>

                    <div className="mt-auto flex items-center justify-between border-t border-line pt-3 text-xs text-ink-muted">
                      <span className="flex items-center gap-1.5 truncate">
                        <span className="truncate">
                          {isMine ? 'Your shelf' : book.ownerName}
                        </span>
                        {book.ownerRating && book.ownerRating > 0 ? (
                          <span className="inline-flex shrink-0 items-center gap-0.5 font-mono text-[11px] tabular-nums text-ink">
                            <Star className="h-3 w-3 fill-amber-ink text-amber-ink" aria-hidden="true" />
                            {book.ownerRating.toFixed(1)}
                          </span>
                        ) : null}
                        <span className="truncate text-ink-subtle">
                          · {book.ownerNeighborhood}
                        </span>
                      </span>
                      <span className="shrink-0 pl-2 font-mono tabular-nums text-forest">
                        ₹5/10 km
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
        </>
        )}
      </section>

      {/* Quiet 3-Column Pricing & Workflow Strip */}
      <section className="mx-auto mt-16 max-w-[1200px] px-6">
        <div className="border-t border-line pt-12">
          <div className="max-w-xl">
            <h2 className="font-display text-2xl font-normal tracking-[-0.02em] text-ink">
              Simple student pricing &amp; tracked returns
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">
              No book purchase fees, no subscriptions—just ₹5 for every 10 km of delivery
              between students.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-8 md:grid-cols-3">
            <div className="space-y-2 border-t border-line pt-5">
              <p className="font-mono text-xs tabular-nums text-forest">01.</p>
              <h3 className="text-base font-semibold text-ink">
                Give academic or non-academic books
              </h3>
              <p className="text-sm leading-relaxed text-ink-muted">
                Post textbooks with course codes and semesters alongside novels, essays,
                and exam prep guides.
              </p>
            </div>
            <div className="space-y-2 border-t border-line pt-5">
              <p className="font-mono text-xs tabular-nums text-forest">02.</p>
              <h3 className="text-base font-semibold text-ink">
                Take for ₹0 · pay ₹5 per 10 km
              </h3>
              <p className="text-sm leading-relaxed text-ink-muted">
                1–10 km delivery costs ₹5, 11–20 km costs ₹10, and direct campus handover
                costs ₹0.
              </p>
            </div>
            <div className="space-y-2 border-t border-line pt-5">
              <p className="font-mono text-xs tabular-nums text-forest">03.</p>
              <h3 className="text-base font-semibold text-ink">
                Trace live location &amp; return cleanly
              </h3>
              <p className="text-sm leading-relaxed text-ink-muted">
                Follow the courier route pin from pickup to drop-off, then schedule a
                return pickup when your semester or loan ends.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
