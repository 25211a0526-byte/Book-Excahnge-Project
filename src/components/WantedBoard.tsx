import { useMemo, useState } from 'react';
import { BookOpenCheck, Plus, Search, Trash2, X } from 'lucide-react';
import { BookCategory, StudyStage, UserProfile, WantedBook } from '../types';
import {
  STUDY_SEMESTERS,
  STUDY_STAGE_LABELS,
  STUDY_STAGE_OPTIONS,
  formatMonthDay,
  genresForCategory,
} from '../utils/storage';

interface WantedBoardProps {
  wantedBooks: WantedBook[];
  currentUser: UserProfile | null;
  onRequireAuth: () => void;
  onCreateWanted: (payload: Record<string, unknown>) => Promise<void>;
  onDeleteWanted: (id: string) => Promise<void>;
  onOfferWanted: (id: string, note: string) => Promise<void>;
}

const URGENCY_LABELS: Record<WantedBook['urgency'], string> = {
  exam_week: 'Exam week',
  this_month: 'This month',
  flexible: 'Flexible',
};

export default function WantedBoard({
  wantedBooks,
  currentUser,
  onRequireAuth,
  onCreateWanted,
  onDeleteWanted,
  onOfferWanted,
}: WantedBoardProps) {
  const [query, setQuery] = useState('');
  const [stageFilter, setStageFilter] = useState<'all' | StudyStage>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | BookCategory>('all');
  const [urgencyFilter, setUrgencyFilter] = useState<'all' | WantedBook['urgency']>('all');

  const [showPostForm, setShowPostForm] = useState(false);
  const [posting, setPosting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [category, setCategory] = useState<BookCategory>('academic');
  const [studyStage, setStudyStage] = useState<StudyStage>(
    currentUser?.studyStage ?? 'undergrad_19_21'
  );
  const [subject, setSubject] = useState('Computer Science');
  const [semester, setSemester] = useState('Sem 3');
  const [urgency, setUrgency] = useState<WantedBook['urgency']>('this_month');
  const [note, setNote] = useState('');

  const [offeringTarget, setOfferingTarget] = useState<WantedBook | null>(null);
  const [offerNote, setOfferNote] = useState('');
  const [offerSubmitting, setOfferSubmitting] = useState(false);
  const [offerError, setOfferError] = useState<string | null>(null);

  const subjectOptions = useMemo(() => genresForCategory(category), [category]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return wantedBooks.filter((w) => {
      if (categoryFilter !== 'all' && w.category !== categoryFilter) return false;
      if (stageFilter !== 'all' && w.studyStage !== stageFilter) return false;
      if (urgencyFilter !== 'all' && w.urgency !== urgencyFilter) return false;
      if (!q) return true;
      return (
        w.title.toLowerCase().includes(q) ||
        w.author.toLowerCase().includes(q) ||
        w.subject.toLowerCase().includes(q) ||
        w.requesterName.toLowerCase().includes(q) ||
        w.requesterNeighborhood.toLowerCase().includes(q)
      );
    });
  }, [wantedBooks, query, categoryFilter, stageFilter, urgencyFilter]);

  const openPostForm = () => {
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    setStudyStage(currentUser.studyStage);
    setFormError(null);
    setShowPostForm(true);
  };

  const handleSubmitWanted = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!title.trim()) {
      setFormError('Enter the book title you need.');
      return;
    }
    setPosting(true);
    try {
      await onCreateWanted({
        title: title.trim(),
        author: author.trim() || 'Any edition',
        category,
        studyStage,
        subject: subject || subjectOptions[0] || 'General',
        semester: category === 'academic' ? semester : undefined,
        urgency,
        note: note.trim(),
      });
      setTitle('');
      setAuthor('');
      setNote('');
      setShowPostForm(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not post request.');
    } finally {
      setPosting(false);
    }
  };

  const openOfferModal = (item: WantedBook) => {
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    setOfferingTarget(item);
    setOfferNote(
      `Hi ${item.requesterName}, I have a clean copy of "${item.title}" available to share around ${currentUser.neighborhood}.`
    );
    setOfferError(null);
  };

  const handleOfferSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!offeringTarget) return;
    setOfferError(null);
    setOfferSubmitting(true);
    try {
      await onOfferWanted(offeringTarget.id, offerNote.trim());
      setOfferingTarget(null);
      setOfferNote('');
    } catch (err) {
      setOfferError(err instanceof Error ? err.message : 'Could not send offer.');
    } finally {
      setOfferSubmitting(false);
    }
  };

  return (
    <div>
      {/* Controls & Post Trigger */}
      <div className="mb-8 flex flex-col gap-4 border-b border-line pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-subtle">
            Student Request Board
          </p>
          <p className="mt-1 max-w-2xl text-sm text-ink-muted">
            Post a textbook, exam guide, or novel you need urgently. Students with a spare copy can message you directly to arrange pickup or ₹5/10 km delivery.
          </p>
        </div>
        <button
          type="button"
          onClick={openPostForm}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md bg-forest px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-forest-hover cursor-pointer whitespace-nowrap"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Post a book you need
        </button>
      </div>

      {/* Filters */}
      <div className="mb-8 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="relative w-full md:max-w-xs">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle"
            aria-hidden="true"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search wanted title, subject, student…"
            className="h-10 w-full rounded-md border border-line bg-surface py-2 pl-9 pr-3 text-sm text-ink placeholder:text-ink-subtle focus:border-forest focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter wanted books by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'all' | BookCategory)}
            className="h-10 rounded-md border border-line bg-surface px-3 text-sm text-ink focus:border-forest focus:outline-none"
          >
            <option value="all">All categories</option>
            <option value="academic">Academic &amp; Study</option>
            <option value="non_academic">Non-Academic</option>
          </select>

          <select
            aria-label="Filter wanted books by study stage"
            value={stageFilter}
            onChange={(e) => setStageFilter(e.target.value as 'all' | StudyStage)}
            className="h-10 rounded-md border border-line bg-surface px-3 text-sm text-ink focus:border-forest focus:outline-none"
          >
            <option value="all">All stages (16–25)</option>
            {STUDY_STAGE_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.shortLabel}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter wanted books by urgency"
            value={urgencyFilter}
            onChange={(e) =>
              setUrgencyFilter(e.target.value as 'all' | WantedBook['urgency'])
            }
            className="h-10 rounded-md border border-line bg-surface px-3 text-sm text-ink focus:border-forest focus:outline-none"
          >
            <option value="all">Any urgency</option>
            <option value="exam_week">Exam week</option>
            <option value="this_month">This month</option>
            <option value="flexible">Flexible</option>
          </select>
        </div>
      </div>

      {/* Wanted Requests List */}
      {filtered.length === 0 ? (
        <div className="rounded-lg border border-line bg-surface px-6 py-12 text-center">
          <p className="font-display text-xl text-ink">No matching wanted requests</p>
          <p className="mt-1 text-sm text-ink-muted">
            Post what you are looking for so nearby students know to share it.
          </p>
          <button
            type="button"
            onClick={openPostForm}
            className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-forest px-4 py-2 text-sm font-medium text-white hover:bg-forest-hover cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Post a wanted book
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => {
            const isOwn = currentUser?.id === item.requesterId;
            return (
              <article
                key={item.id}
                className="flex h-full flex-col rounded-md border border-line bg-surface p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-subtle">
                    {item.category === 'academic' ? 'Academic' : 'Non-Academic'} ·{' '}
                    {item.subject}
                  </p>
                  <span
                    className={`shrink-0 text-[11px] font-semibold uppercase tracking-[0.05em] ${
                      item.urgency === 'exam_week'
                        ? 'text-amber-ink'
                        : 'text-ink-muted'
                    }`}
                  >
                    {URGENCY_LABELS[item.urgency]}
                  </span>
                </div>

                <h3 className="mt-2 font-display text-[20px] font-normal leading-[1.25] tracking-[-0.01em] text-ink">
                  {item.title}
                </h3>
                <p className="mt-1 text-xs text-ink-muted">
                  {item.author}
                  {item.semester ? ` · ${item.semester}` : ''}
                </p>

                <p className="mt-2 text-xs text-ink-subtle">
                  {STUDY_STAGE_LABELS[item.studyStage]}
                </p>

                {item.note && (
                  <p className="mt-3 pb-4 text-sm leading-relaxed text-ink-muted">
                    {item.note}
                  </p>
                )}

                <div className="mt-auto border-t border-line pt-4">
                  <div className="flex items-center justify-between gap-2 text-xs text-ink-muted">
                    <span className="truncate">
                      {item.requesterName} · {item.requesterNeighborhood}
                    </span>
                    <span className="shrink-0 font-mono text-[11px] text-ink-subtle tabular-nums">
                      {formatMonthDay(item.createdAt)}
                    </span>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2">
                    <span className="text-[11px] text-ink-subtle">
                      {item.status === 'fulfilled' ? 'Fulfilled' : 'Open request'}
                    </span>
                    {isOwn ? (
                      <button
                        type="button"
                        onClick={() => {
                          void onDeleteWanted(item.id);
                        }}
                        className="inline-flex items-center gap-1 rounded-md border border-line px-2.5 py-1.5 text-xs font-medium text-crimson transition-colors hover:bg-surface-muted cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Remove
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openOfferModal(item)}
                        className="inline-flex items-center gap-1.5 rounded-md bg-forest px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-forest-hover cursor-pointer"
                      >
                        <BookOpenCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        I have this copy
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Post Wanted Book Modal */}
      {showPostForm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4 backdrop-blur-[2px]"
          onClick={() => setShowPostForm(false)}
        >
          <div
            className="w-full max-w-lg rounded-lg border border-line bg-surface p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-line pb-4">
              <div>
                <h2 className="font-display text-2xl font-normal text-ink">
                  Post a book you need
                </h2>
                <p className="mt-0.5 text-xs text-ink-muted">
                  Nearby students with a spare copy can reach out directly.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setShowPostForm(false)}
                className="rounded-md p-1.5 text-ink-subtle hover:bg-surface-muted hover:text-ink cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSubmitWanted} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-ink">
                  Book title
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Operating System Concepts"
                  className="mt-1 h-10 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink focus:border-forest focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-ink">
                    Author / Edition
                  </label>
                  <input
                    type="text"
                    value={author}
                    onChange={(e) => setAuthor(e.target.value)}
                    placeholder="Silberschatz (any edition)"
                    className="mt-1 h-10 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink focus:border-forest focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => {
                      const next = e.target.value as BookCategory;
                      setCategory(next);
                      setSubject(genresForCategory(next)[0] || 'General');
                    }}
                    className="mt-1 h-10 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink focus:border-forest focus:outline-none"
                  >
                    <option value="academic">Academic &amp; Study</option>
                    <option value="non_academic">Non-Academic</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-ink">
                    Study stage
                  </label>
                  <select
                    value={studyStage}
                    onChange={(e) => setStudyStage(e.target.value as StudyStage)}
                    className="mt-1 h-10 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink focus:border-forest focus:outline-none"
                  >
                    {STUDY_STAGE_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink">
                    Subject / Genre
                  </label>
                  <select
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="mt-1 h-10 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink focus:border-forest focus:outline-none"
                  >
                    {subjectOptions.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {category === 'academic' && (
                  <div>
                    <label className="block text-xs font-medium text-ink">
                      Semester / Level
                    </label>
                    <select
                      value={semester}
                      onChange={(e) => setSemester(e.target.value)}
                      className="mt-1 h-10 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink focus:border-forest focus:outline-none"
                    >
                      {STUDY_SEMESTERS.map((sem) => (
                        <option key={sem} value={sem}>
                          {sem}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <div className={category === 'academic' ? '' : 'sm:col-span-2'}>
                  <label className="block text-xs font-medium text-ink">
                    How soon do you need it?
                  </label>
                  <select
                    value={urgency}
                    onChange={(e) =>
                      setUrgency(e.target.value as WantedBook['urgency'])
                    }
                    className="mt-1 h-10 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink focus:border-forest focus:outline-none"
                  >
                    <option value="exam_week">Exam week (urgent)</option>
                    <option value="this_month">This month</option>
                    <option value="flexible">Flexible</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-ink">
                  Note for potential lenders
                </label>
                <textarea
                  rows={3}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Share preferred return window, edition notes, or campus pickup spot."
                  className="mt-1 w-full rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink focus:border-forest focus:outline-none"
                />
              </div>

              {formError && (
                <p className="text-xs font-medium text-crimson" role="alert">
                  {formError}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowPostForm(false)}
                  className="rounded-md border border-line-strong px-4 py-2 text-sm font-medium text-ink hover:bg-surface-muted cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={posting}
                  className="rounded-md bg-forest px-4 py-2 text-sm font-medium text-white hover:bg-forest-hover disabled:opacity-60 cursor-pointer"
                >
                  {posting ? 'Posting…' : 'Post wanted request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Offer Copy Modal */}
      {offeringTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4 backdrop-blur-[2px]"
          onClick={() => setOfferingTarget(null)}
        >
          <div
            className="w-full max-w-md rounded-lg border border-line bg-surface p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-line pb-4">
              <div>
                <h2 className="font-display text-2xl font-normal text-ink">
                  Offer your copy
                </h2>
                <p className="mt-0.5 text-xs text-ink-muted">
                  Message {offeringTarget.requesterName} about “{offeringTarget.title}”.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setOfferingTarget(null)}
                className="rounded-md p-1.5 text-ink-subtle hover:bg-surface-muted hover:text-ink cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleOfferSubmit} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-ink">
                  Message to {offeringTarget.requesterName}
                </label>
                <textarea
                  rows={4}
                  required
                  value={offerNote}
                  onChange={(e) => setOfferNote(e.target.value)}
                  className="mt-1 w-full rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink focus:border-forest focus:outline-none"
                />
              </div>

              {offerError && (
                <p className="text-xs font-medium text-crimson" role="alert">
                  {offerError}
                </p>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setOfferingTarget(null)}
                  className="rounded-md border border-line-strong px-4 py-2 text-sm font-medium text-ink hover:bg-surface-muted cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={offerSubmitting}
                  className="rounded-md bg-forest px-4 py-2 text-sm font-medium text-white hover:bg-forest-hover disabled:opacity-60 cursor-pointer"
                >
                  {offerSubmitting ? 'Sending…' : 'Send offer & connect'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
