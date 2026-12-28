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
      if (book.status === 'paused' || book.approvalStatus !== 'approved') return false;
      if (categoryFilter !== 'all' && book.category !== categoryFilter) {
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
    modeFilter,
    genreFilter,
    semesterFilter,
    conditionFilter,
    sortKey,
  ]);

  const academicCount = books.filter(
    (b) => b.status !== 'paused' && b.approvalStatus === 'approved' && b.category === 'academic'
  ).length;
  const nonAcademicCount = books.filter(
    (b) => b.status !== 'paused' && b.approvalStatus === 'approved' && b.category === 'non_academic'
  ).length;
  const hasAlerts =
    Boolean(currentUser) &&
    (pendingIncomingRequestsCount > 0 ||
      pendingConnectionsCount > 0 ||
      dueSoonOrdersCount > 0);
  const hasFilters =
    query.trim() !== '' ||
    categoryFilter !== 'all' ||
    modeFilter !== 'all' ||
    genreFilter !== 'All' ||
    semesterFilter !== 'All' ||
    conditionFilter !== 'All';

  const resetAll = () => {
    setQuery('');
    setCategoryFilter('all');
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
      {/* Hero Split Section */}
      <section className="grid grid-cols-1 border-b border-line lg:grid-cols-[1.15fr_0.85fr] lg:min-h-[480px]">
        <div className="flex flex-col justify-between bg-paper px-6 py-12 lg:border-r lg:border-line lg:px-10 lg:py-16 lg:pr-14">
          <div>
            <div className="mb-5 flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-forest">
              <span className="inline-block h-px w-3.5 bg-forest" aria-hidden="true" />
              <span>Campus Library Exchange · Verified Students</span>
            </div>
            <h1 className="font-display text-[clamp(2.7rem,4.6vw,3.85rem)] leading-[0.98] font-semibold tracking-[-0.03em] text-ink">
              Pass along textbooks.
              <br />
              Build a shared campus shelf.
            </h1>
            <p className="mt-6 max-w-[54ch] text-[15px] leading-[1.65] text-ink-muted">
              A dedicated book exchange for students of our college, verified by official
              email and roll number. Borrow core textbooks, swap past-semester copies, and
              discover great reads from classmates across every department.
            </p>
          </div>

          <div className="mt-9 flex flex-wrap items-center gap-3.5">
            <button
              type="button"
              onClick={() => scrollToCatalog('all')}
              className="inline-flex items-center gap-2.5 rounded-full bg-forest px-6 py-3 text-[13px] font-semibold text-white cursor-pointer transition-colors duration-150 hover:bg-forest-hover whitespace-nowrap shrink-0"
            >
              Take a book
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onPostBook}
              className="inline-flex items-center gap-2 rounded-full border border-line-strong bg-transparent px-6 py-3 text-[13px] font-semibold text-ink cursor-pointer transition-colors duration-150 hover:bg-surface whitespace-nowrap shrink-0"
            >
              Give a book
            </button>
            <button
              type="button"
              onClick={onGoToStudents}
              className="px-3 py-2 text-[13px] font-semibold text-forest underline underline-offset-4 cursor-pointer whitespace-nowrap shrink-0 hover:text-forest-hover"
            >
              Connect with students
            </button>
          </div>
        </div>

        <div className="archival-hatch flex min-h-[320px] items-center justify-center p-8 lg:p-10">
          <div className="relative flex h-full min-h-[280px] w-full max-w-[460px] flex-col justify-end overflow-hidden border border-line-strong bg-archival-plate shadow-[12px_16px_0px_rgba(25,27,29,0.08)]">
            {!heroImageFailed ? (
              <>
                <img
                  src={HERO_IMAGE_PATH}
                  alt="Neatly stacked hardcover books beside a tied kraft paper delivery parcel"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImageFailed(true)}
                  className="h-full w-full flex-1 object-cover"
                />
                <div className="border-t border-line bg-paper/95 px-5 py-3">
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">
                    Archival Plate · Campus Exchange Catalogue
                  </p>
                </div>
              </>
            ) : (
              <div className="flex h-full flex-col justify-end p-6">
                <p className="font-display text-[1.6rem] font-bold text-ink">
                  Campus Library Registry
                </p>
                <p className="mt-1.5 text-xs text-ink-muted">
                  Physical exchange catalogue &amp; student loan desk.
                </p>
                <p className="mt-4 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">
                  Archival Plate · Campus Exchange Catalogue
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Metric Shelf Strip */}
      <section className="grid grid-cols-2 border-b border-line bg-surface sm:grid-cols-4">
        <button
          type="button"
          onClick={() => scrollToCatalog('academic')}
          className="border-r border-b border-line px-6 py-6 text-left cursor-pointer transition-colors hover:bg-paper sm:border-b-0 lg:px-8"
        >
          <p className="font-display text-[2.4rem] leading-none font-bold tabular-nums text-ink">
            {academicCount}
          </p>
          <p className="mt-1.5 text-xs font-medium text-ink-muted">Academic study books</p>
        </button>
        <button
          type="button"
          onClick={() => scrollToCatalog('non_academic')}
          className="border-b border-line px-6 py-6 text-left cursor-pointer transition-colors hover:bg-paper sm:border-r sm:border-b-0 lg:px-8"
        >
          <p className="font-display text-[2.4rem] leading-none font-bold tabular-nums text-ink">
            {nonAcademicCount}
          </p>
          <p className="mt-1.5 text-xs font-medium text-ink-muted">Non-academic reads</p>
        </button>
        <div className="border-r border-line px-6 py-6 lg:px-8">
          <p className="font-display text-[2.4rem] leading-none font-bold tabular-nums text-forest">
            15 Days
          </p>
          <p className="mt-1.5 text-xs font-medium text-ink-muted">Standard borrow window</p>
        </div>
        <button
          type="button"
          onClick={onGoToDeliveries}
          className="px-6 py-6 text-left cursor-pointer transition-colors hover:bg-paper lg:px-8"
        >
          <p className="font-display text-[2.4rem] leading-none font-bold tabular-nums text-ink">
            {activeDeliveriesCount}
          </p>
          <p className="mt-1.5 text-xs font-medium text-ink-muted">Active campus handovers</p>
        </button>
      </section>

      {/* Action Alerts strip (only when signed in with actionable items) */}
      {hasAlerts && (
        <div className="border-b border-line bg-surface-muted/70 px-6 py-3 lg:px-10">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-subtle">
              Needs attention
            </span>
            {pendingIncomingRequestsCount > 0 && (
              <button
                type="button"
                onClick={onGoToExchanges}
                className="font-semibold text-forest hover:underline cursor-pointer"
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
                className="font-semibold text-forest hover:underline cursor-pointer"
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
                className="font-semibold text-amber-ink hover:underline cursor-pointer"
              >
                {dueSoonOrdersCount}{' '}
                {dueSoonOrdersCount === 1
                  ? 'book due soon / overdue'
                  : 'books due soon / overdue'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Catalog Main Area */}
      <section id="catalog" className="px-6 py-14 lg:px-10">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-line pb-5">
          <div
            role="tablist"
            aria-label="Browse board"
            className="inline-flex items-center rounded-full border border-line bg-surface-muted p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={boardTab === 'available'}
              onClick={() => setBoardTab('available')}
              className={`rounded-full px-5 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                boardTab === 'available'
                  ? 'bg-surface text-ink shadow-[0_2px_8px_rgba(0,0,0,0.06)]'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Available Books (
              {books.filter((b) => b.status !== 'paused' && b.approvalStatus === 'approved').length}
              )
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={boardTab === 'wanted'}
              onClick={() => setBoardTab('wanted')}
              className={`rounded-full px-5 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                boardTab === 'wanted'
                  ? 'bg-surface text-ink shadow-[0_2px_8px_rgba(0,0,0,0.06)]'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Wanted Board ({wantedBooks.length})
            </button>
          </div>
          <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-subtle">
            Verified by college email &amp; roll number
          </span>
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
        <div className="mb-7 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <h2 className="font-display text-[2.2rem] leading-tight font-semibold tracking-[-0.02em] text-ink">
              Take or Exchange Books
            </h2>
            <p className="mt-1 text-[13.5px] text-ink-muted">
              Showing{' '}
              <strong className="font-mono tabular-nums text-ink">
                {visibleBooks.length}
              </strong>{' '}
              {visibleBooks.length === 1 ? 'listing' : 'listings'} · Every listing belongs to a fellow classmate. Request a borrow, swap a copy you have finished, or claim a donated edition for the semester.
            </p>
          </div>

          <div
            role="group"
            aria-label="Book category"
            className="flex flex-wrap items-center gap-1.5"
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
                className={`rounded-[4px] border px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  categoryFilter === tab.id
                    ? 'border-ink bg-ink text-white'
                    : 'border-line bg-surface text-ink-muted hover:border-line-strong hover:text-ink'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mb-10 rounded-xl border border-line bg-surface p-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
            <div className="relative md:col-span-4">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-3.5 w-3.5 -translate-y-1/2 text-ink-subtle"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Title, course code, student…"
                aria-label="Search books"
                className="h-10 w-full rounded-[6px] border border-line bg-paper pl-9 pr-9 text-[13px] text-ink placeholder:text-ink-subtle focus:border-forest focus:bg-surface"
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

            <div className="md:col-span-3">
              <select
                value={genreFilter}
                onChange={(e) => setGenreFilter(e.target.value)}
                aria-label="Filter by subject"
                className="h-10 w-full rounded-[6px] border border-line bg-paper px-3 text-[13px] text-ink focus:border-forest focus:bg-surface"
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
                  className="h-10 w-full rounded-[6px] border border-line bg-paper px-3 text-[13px] text-ink focus:border-forest focus:bg-surface"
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
                  className="h-10 w-full rounded-[6px] border border-line bg-paper px-3 text-[13px] text-ink focus:border-forest focus:bg-surface"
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
                className="h-10 w-full rounded-[6px] border border-line bg-paper px-3 text-[13px] text-ink focus:border-forest focus:bg-surface"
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
                className="h-10 w-full rounded-[6px] border border-line bg-paper px-3 text-[13px] text-ink focus:border-forest focus:bg-surface"
              >
                <option value="newest">Newest</option>
                <option value="title">Title (A–Z)</option>
                <option value="return_days">Longest loan</option>
              </select>
            </div>
          </div>

          {hasFilters && (
            <div className="mt-3 flex items-center justify-between border-t border-line pt-3 text-xs text-ink-muted">
              <span>Filters active</span>
              <button
                type="button"
                onClick={resetAll}
                className="font-semibold text-forest hover:underline cursor-pointer"
              >
                Reset all filters
              </button>
            </div>
          )}
        </div>

        {/* Book Grid */}
        {visibleBooks.length === 0 ? (
          <div className="my-16 rounded-lg border border-line bg-surface px-6 py-16 text-center">
            <h3 className="font-display text-2xl font-semibold text-ink">No matching books found</h3>
            <p className="mt-2 text-sm text-ink-muted">
              Try resetting your filters or post a book from your own shelf.
            </p>
            <div className="mt-6 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={resetAll}
                className="rounded-full border border-line-strong px-5 py-2 text-xs font-semibold text-ink cursor-pointer hover:bg-surface-muted"
              >
                Clear filters
              </button>
              <button
                type="button"
                onClick={onPostBook}
                className="rounded-full bg-forest px-5 py-2 text-xs font-semibold text-white cursor-pointer hover:bg-forest-hover"
              >
                Give a Book
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-7 sm:grid-cols-2 lg:grid-cols-3">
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
                  className="group flex h-full cursor-pointer flex-col rounded-lg border border-line bg-surface p-5 transition-[transform,box-shadow,border-color] duration-200 ease-out hover:-translate-y-[3px] hover:border-line-strong hover:shadow-[0_12px_28px_rgba(0,0,0,0.06)]"
                >
                  <div className="relative mb-4">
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
                      className={`absolute top-2.5 right-2.5 inline-flex h-8 w-8 items-center justify-center rounded-full border bg-surface/92 transition-colors cursor-pointer ${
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

                  <div className="flex flex-1 flex-col">
                    <div className="mb-2 flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.08em] text-ink-subtle">
                      <span className="truncate">{categoryText}</span>
                      <span
                        className={`shrink-0 font-semibold ${
                          book.status === 'available'
                            ? 'text-forest'
                            : 'text-amber-ink'
                        }`}
                      >
                        {availabilityLabel}
                      </span>
                    </div>

                    <h3 className="font-display text-[1.35rem] leading-[1.15] font-bold text-ink group-hover:text-forest transition-colors">
                      {book.title}
                    </h3>
                    <p className="mt-1 text-[13px] text-ink-muted">
                      {book.author}
                      {book.courseCode ? (
                        <span className="ml-1.5 rounded-[3px] bg-surface-muted px-1.5 py-0.5 font-mono text-[11px] text-ink">
                          {book.courseCode}
                        </span>
                      ) : null}
                    </p>

                    <div className="mt-2.5 mb-3 text-[11px] text-ink-subtle">
                      {STUDY_STAGE_LABELS[book.studyStage]}
                    </div>

                    <div className="mt-auto flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-dashed border-line pt-3 text-xs text-ink-subtle">
                      <span>{book.genre}</span>
                      <span aria-hidden="true">·</span>
                      <span>{book.condition}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono font-semibold text-ink">
                        {book.mode === 'donate'
                          ? 'Donation'
                          : book.mode === 'exchange'
                          ? 'Swap'
                          : 'Borrow'}
                      </span>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-3 text-xs">
                      <span className="flex items-center gap-1.5 truncate text-ink-muted">
                        <strong className="truncate font-semibold text-ink">
                          {isMine ? 'Your shelf' : book.ownerName}
                        </strong>
                        {book.ownerRating && book.ownerRating > 0 ? (
                          <span className="inline-flex shrink-0 items-center gap-0.5 font-mono text-[11px] tabular-nums text-ink-muted">
                            <Star className="h-3 w-3 fill-amber-ink text-amber-ink" aria-hidden="true" />
                            {book.ownerRating.toFixed(1)}
                          </span>
                        ) : null}
                        <span className="truncate text-ink-subtle">
                          · {book.ownerNeighborhood}
                        </span>
                      </span>
                      <span className="shrink-0 rounded-[4px] bg-forest-soft px-2 py-0.5 font-mono text-[11px] font-semibold text-forest">
                        {book.returnDays}d loan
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

      {/* Process Flow */}
      <section className="border-t border-line bg-surface px-6 py-16 lg:px-10">
        <div className="mb-10 max-w-[580px]">
          <p className="mb-2 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-forest">
            Process
          </p>
          <h2 className="font-display text-[2.3rem] leading-tight font-semibold tracking-[-0.02em] text-ink">
            How campus book sharing works
          </h2>
          <p className="mt-2 text-sm leading-[1.6] text-ink-muted">
            Every book circulates within our college community—keeping great textbooks
            and reads in the hands of students who need them next.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          <div className="flex flex-col rounded-lg border border-line bg-paper px-7 py-8">
            <span className="mb-4 font-mono text-xl font-bold tabular-nums text-forest">
              01
            </span>
            <h3 className="mb-2.5 font-display text-[1.35rem] font-bold text-ink">
              List books from your shelf
            </h3>
            <p className="text-[13.5px] leading-[1.65] text-ink-muted">
              Share textbooks with course codes and semesters alongside novels,
              references, and exam guides you are ready to pass along.
            </p>
          </div>
          <div className="flex flex-col rounded-lg border border-line bg-paper px-7 py-8">
            <span className="mb-4 font-mono text-xl font-bold tabular-nums text-forest">
              02
            </span>
            <h3 className="mb-2.5 font-display text-[1.35rem] font-bold text-ink">
              Borrow, swap, or donate
            </h3>
            <p className="text-[13.5px] leading-[1.65] text-ink-muted">
              Request any available title from a classmate, offer one of your own books
              in exchange, or choose a convenient campus pickup spot.
            </p>
          </div>
          <div className="flex flex-col rounded-lg border border-line bg-paper px-7 py-8">
            <span className="mb-4 font-mono text-xl font-bold tabular-nums text-forest">
              03
            </span>
            <h3 className="mb-2.5 font-display text-[1.35rem] font-bold text-ink">
              Coordinate handover &amp; return
            </h3>
            <p className="text-[13.5px] leading-[1.65] text-ink-muted">
              Admins coordinate campus runners, OTP verification keeps every exchange
              accountable, and verified returns automatically relist the book.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
