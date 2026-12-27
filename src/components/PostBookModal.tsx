import { ChangeEvent, FormEvent, useEffect, useState } from 'react';
import { LocateFixed, Upload, X } from 'lucide-react';
import {
  AvailabilityMode,
  Book,
  BookBinding,
  BookCategory,
  BookCategoryRecord,
  BookCondition,
  ClothTheme,
  DeliveryMethod,
  GeoPoint,
  StudyStage,
  UserProfile,
} from '../types';
import {
  BOOK_BINDINGS,
  BOOK_CONDITIONS,
  CLOTH_THEMES,
  DEFAULT_BORROW_DAYS,
  DELIVERY_METHOD_LABELS,
  genresForCategory,
  STUDY_SEMESTERS,
  STUDY_STAGE_OPTIONS,
} from '../utils/storage';
import { BookCover } from './BookCover';

interface PostBookModalProps {
  isOpen: boolean;
  editingBook: Book | null;
  profile: UserProfile;
  categories?: BookCategoryRecord[];
  defaultBorrowDays?: number;
  requireApproval?: boolean;
  onClose: () => void;
  onSaveBook: (
    payload: Record<string, unknown>,
    existingId?: string
  ) => Promise<void>;
}

export function PostBookModal({
  isOpen,
  editingBook,
  profile,
  categories,
  defaultBorrowDays = DEFAULT_BORROW_DAYS,
  requireApproval = false,
  onClose,
  onSaveBook,
}: PostBookModalProps) {
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [category, setCategory] = useState<BookCategory>('academic');
  const [studyStage, setStudyStage] = useState<StudyStage>(
    profile.studyStage ?? 'undergrad_19_21'
  );
  const [genre, setGenre] = useState('Computer Science');
  const [semester, setSemester] = useState(STUDY_SEMESTERS[1]);
  const [courseCode, setCourseCode] = useState('');
  const [edition, setEdition] = useState('');
  const [year, setYear] = useState(new Date().getFullYear().toString());
  const [pages, setPages] = useState('280');
  const [isbn, setIsbn] = useState('');
  const [binding, setBinding] = useState<BookBinding>('Paperback');
  const [condition, setCondition] = useState<BookCondition>('Good');
  const [conditionNotes, setConditionNotes] = useState('');
  const [description, setDescription] = useState('');
  const [mode, setMode] = useState<AvailabilityMode>('both');
  const [returnDays, setReturnDays] = useState(defaultBorrowDays);
  const [deliveryMethods, setDeliveryMethods] = useState<DeliveryMethod[]>([
    'courier',
    'locker',
    'pickup',
  ]);
  const [neighborhood, setNeighborhood] = useState(profile.neighborhood);
  const [pickupCoords, setPickupCoords] = useState<GeoPoint | undefined>(
    profile.coords
  );
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const [clothTheme, setClothTheme] = useState<ClothTheme>('forest');
  const [coverImage, setCoverImage] = useState<string | undefined>(undefined);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (editingBook) {
      setTitle(editingBook.title);
      setAuthor(editingBook.author);
      setCategory(editingBook.category);
      setStudyStage(editingBook.studyStage ?? profile.studyStage ?? 'undergrad_19_21');
      setGenre(editingBook.genre);
      setSemester(editingBook.semester || STUDY_SEMESTERS[1]);
      setCourseCode(editingBook.courseCode || '');
      setEdition(editingBook.edition || '');
      setYear(String(editingBook.year));
      setPages(String(editingBook.pages));
      setIsbn(editingBook.isbn);
      setBinding(editingBook.binding);
      setCondition(editingBook.condition);
      setConditionNotes(editingBook.conditionNotes);
      setDescription(editingBook.description);
      setMode(editingBook.mode);
      setReturnDays(editingBook.returnDays);
      setDeliveryMethods(editingBook.deliveryMethods);
      setNeighborhood(editingBook.ownerNeighborhood);
      setPickupCoords(editingBook.pickupCoords || profile.coords);
      setClothTheme(editingBook.clothTheme);
      setCoverImage(editingBook.coverImage);
    } else {
      setTitle('');
      setAuthor('');
      setCategory('academic');
      setStudyStage(profile.studyStage ?? 'undergrad_19_21');
      setGenre('Computer Science');
      setSemester(STUDY_SEMESTERS[1]);
      setCourseCode('');
      setEdition('');
      setYear(String(new Date().getFullYear()));
      setPages('280');
      setIsbn('');
      setBinding('Paperback');
      setCondition('Good');
      setConditionNotes('Clean pages, ready for student exchange.');
      setDescription('');
      setMode('both');
      setReturnDays(defaultBorrowDays);
      setDeliveryMethods(['courier', 'locker', 'pickup']);
      setNeighborhood(profile.neighborhood);
      setPickupCoords(profile.coords);
      setClothTheme('forest');
      setCoverImage(undefined);
    }
    setGpsStatus(null);
    setError('');
  }, [isOpen, editingBook, profile]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const dynamicSubjects = (cat: BookCategory) => {
    if (categories && categories.length > 0) {
      const matched = categories.filter((c) => c.group === cat).map((c) => c.name);
      if (matched.length > 0) return matched;
    }
    return genresForCategory(cat);
  };

  const subjectOptions = dynamicSubjects(category);

  const handleCategoryChange = (next: BookCategory) => {
    setCategory(next);
    const list = dynamicSubjects(next);
    if (!list.includes(genre)) setGenre(list[0]);
  };

  const toggleDeliveryMethod = (method: DeliveryMethod) => {
    setDeliveryMethods((prev) =>
      prev.includes(method) ? prev.filter((m) => m !== method) : [...prev, method]
    );
  };

  const handleImageUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setError('Please choose a cover image smaller than 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCoverImage(reader.result);
        setError('');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCaptureGps = () => {
    if (!navigator.geolocation) {
      setGpsStatus('GPS is unavailable in this browser.');
      return;
    }
    setGpsStatus('Capturing pickup coordinates…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setPickupCoords({
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
          label: neighborhood.trim() || profile.neighborhood,
        });
        setGpsStatus('Pickup GPS pinned for distance & ₹5/10km delivery pricing.');
      },
      () => {
        setGpsStatus('Location denied. Default campus location will be used.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !author.trim()) {
      setError('Book title and author are required.');
      return;
    }
    if (deliveryMethods.length === 0) {
      setError('Select at least one delivery method.');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      await onSaveBook(
        {
          title: title.trim(),
          author: author.trim(),
          category,
          studyStage,
          genre,
          semester: category === 'academic' ? semester : undefined,
          courseCode: category === 'academic' ? courseCode.trim() || undefined : undefined,
          edition: edition.trim() || undefined,
          year: Number(year) || new Date().getFullYear(),
          pages: Math.max(1, Number(pages) || 200),
          isbn: isbn.trim(),
          binding,
          condition,
          conditionNotes: conditionNotes.trim(),
          description: description.trim(),
          mode,
          returnDays,
          deliveryMethods,
          ownerNeighborhood: neighborhood.trim() || profile.neighborhood,
          pickupCoords,
          coverImage: coverImage ?? null,
          clothTheme,
        },
        editingBook?.id
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save book.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="post-book-title"
      onClick={onClose}
    >
      <div
        className="relative max-h-[92vh] w-full max-w-[840px] overflow-y-auto rounded-lg border border-line bg-surface shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-surface px-6 py-4">
          <div>
            <h2
              id="post-book-title"
              className="font-display text-xl font-normal text-ink"
            >
              {editingBook ? 'Edit book listing' : 'Give a book (₹0 listing)'}
            </h2>
            <p className="text-xs text-ink-muted">
              Students only pay ₹5 per 10 km for delivery—no charge for the book.
              {requireApproval ? ' New uploads require admin approval before appearing.' : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close form"
            className="inline-flex h-9 w-9 items-center justify-center rounded-md text-ink-muted cursor-pointer hover:bg-surface-muted hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-8 p-6 md:grid-cols-12">
          {/* Left Cover Preview */}
          <div className="space-y-4 md:col-span-4">
            <div className="overflow-hidden rounded-md border border-line">
              <BookCover
                title={title || 'Untitled Copy'}
                author={author || 'Author Name'}
                coverImage={coverImage}
                clothTheme={clothTheme}
              />
            </div>

            <div className="space-y-2.5">
              <p className="text-xs font-medium text-ink">Cover appearance</p>
              <div className="flex flex-wrap gap-2">
                {CLOTH_THEMES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    title={t.label}
                    aria-label={t.label}
                    onClick={() => {
                      setClothTheme(t.id);
                      setCoverImage(undefined);
                    }}
                    className={`h-7 w-7 rounded-sm cursor-pointer transition-transform hover:scale-105 ${
                      !coverImage && clothTheme === t.id
                        ? 'ring-2 ring-forest ring-offset-2'
                        : 'border border-line'
                    }`}
                    style={{ backgroundColor: t.swatch }}
                  />
                ))}
              </div>

              <label className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-md border border-line-strong bg-paper px-3 py-2 text-xs font-medium text-ink cursor-pointer hover:bg-surface-muted">
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                {coverImage ? 'Replace photo' : 'Upload cover photo'}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="sr-only"
                />
              </label>

              {coverImage && (
                <button
                  type="button"
                  onClick={() => setCoverImage(undefined)}
                  className="block w-full text-center text-xs text-ink-muted hover:text-ink cursor-pointer"
                >
                  Use cloth-bound cover instead
                </button>
              )}
            </div>
          </div>

          {/* Right Form Fields */}
          <div className="space-y-4 md:col-span-8">
            {/* Academic vs Non-Academic Switch */}
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-surface-muted p-1">
              <button
                type="button"
                onClick={() => handleCategoryChange('academic')}
                className={`rounded-md py-2 text-xs font-medium cursor-pointer transition-colors ${
                  category === 'academic'
                    ? 'bg-surface text-ink shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                Academic / Study Book
              </button>
              <button
                type="button"
                onClick={() => handleCategoryChange('non_academic')}
                className={`rounded-md py-2 text-xs font-medium cursor-pointer transition-colors ${
                  category === 'non_academic'
                    ? 'bg-surface text-ink shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                Non-Academic / General
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label
                  htmlFor="book-title-input"
                  className="mb-1 block text-xs font-medium text-ink"
                >
                  Book title
                </label>
                <input
                  id="book-title-input"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={
                    category === 'academic'
                      ? 'e.g., Operating System Concepts'
                      : 'e.g., The Alchemist'
                  }
                  className="h-10 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink focus:border-forest"
                />
              </div>

              <div>
                <label
                  htmlFor="book-author-input"
                  className="mb-1 block text-xs font-medium text-ink"
                >
                  Author
                </label>
                <input
                  id="book-author-input"
                  type="text"
                  required
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                  placeholder="Full author name"
                  className="h-10 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink focus:border-forest"
                />
              </div>

              <div>
                <label
                  htmlFor="book-genre-select"
                  className="mb-1 block text-xs font-medium text-ink"
                >
                  Subject / genre
                </label>
                <select
                  id="book-genre-select"
                  value={genre}
                  onChange={(e) => setGenre(e.target.value)}
                  className="h-10 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink focus:border-forest"
                >
                  {subjectOptions.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="book-stage-select"
                  className="mb-1 block text-xs font-medium text-ink"
                >
                  Student age / study stage
                </label>
                <select
                  id="book-stage-select"
                  value={studyStage}
                  onChange={(e) => setStudyStage(e.target.value as StudyStage)}
                  className="h-10 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink focus:border-forest"
                >
                  {STUDY_STAGE_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {category === 'academic' && (
                <>
                  <div>
                    <label
                      htmlFor="book-semester-select"
                      className="mb-1 block text-xs font-medium text-ink"
                    >
                      Semester / exam
                    </label>
                    <select
                      id="book-semester-select"
                      value={semester}
                      onChange={(e) => setSemester(e.target.value)}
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
                      htmlFor="book-course-input"
                      className="mb-1 block text-xs font-medium text-ink"
                    >
                      Course code / edition
                    </label>
                    <input
                      id="book-course-input"
                      type="text"
                      value={courseCode}
                      onChange={(e) => setCourseCode(e.target.value)}
                      placeholder="e.g., CS-204"
                      className="h-10 w-full rounded-md border border-line bg-surface px-3 font-mono text-sm text-ink focus:border-forest"
                    />
                  </div>
                </>
              )}

              <div>
                <label
                  htmlFor="book-binding-select"
                  className="mb-1 block text-xs font-medium text-ink"
                >
                  Binding
                </label>
                <select
                  id="book-binding-select"
                  value={binding}
                  onChange={(e) => setBinding(e.target.value as BookBinding)}
                  className="h-10 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink focus:border-forest"
                >
                  {BOOK_BINDINGS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="book-condition-select"
                  className="mb-1 block text-xs font-medium text-ink"
                >
                  Condition
                </label>
                <select
                  id="book-condition-select"
                  value={condition}
                  onChange={(e) => setCondition(e.target.value as BookCondition)}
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
                  htmlFor="book-mode-select"
                  className="mb-1 block text-xs font-medium text-ink"
                >
                  Give / exchange mode
                </label>
                <select
                  id="book-mode-select"
                  value={mode}
                  onChange={(e) => setMode(e.target.value as AvailabilityMode)}
                  className="h-10 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink focus:border-forest"
                >
                  <option value="both">Swap or borrow &amp; return</option>
                  <option value="exchange">1-for-1 swap only</option>
                  <option value="borrow">Borrow &amp; return only</option>
                  <option value="donate">Donate for free (₹0)</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="book-return-days"
                  className="mb-1 block text-xs font-medium text-ink"
                >
                  Return window
                </label>
                <select
                  id="book-return-days"
                  value={returnDays}
                  onChange={(e) => setReturnDays(Number(e.target.value))}
                  className="h-10 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink focus:border-forest"
                >
                  <option value={7}>7 days</option>
                  <option value={14}>14 days</option>
                  <option value={15}>15 days (standard policy)</option>
                  <option value={21}>21 days</option>
                  <option value={30}>30 days</option>
                  <option value={60}>60 days (semester)</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="book-neighborhood-input"
                  className="mb-1 block text-xs font-medium text-ink"
                >
                  Pickup hostel / area
                </label>
                <input
                  id="book-neighborhood-input"
                  type="text"
                  value={neighborhood}
                  onChange={(e) => setNeighborhood(e.target.value)}
                  className="h-10 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink focus:border-forest"
                />
              </div>

              <div className="flex flex-col justify-end">
                <button
                  type="button"
                  onClick={handleCaptureGps}
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-md border border-line-strong bg-paper px-3 text-xs font-medium text-ink cursor-pointer hover:bg-surface-muted"
                >
                  <LocateFixed className="h-3.5 w-3.5 text-forest" aria-hidden="true" />
                  Pin pickup GPS location
                </button>
              </div>
            </div>

            {gpsStatus && (
              <p className="text-[11px] text-ink-muted">{gpsStatus}</p>
            )}

            <div>
              <span className="mb-1.5 block text-xs font-medium text-ink">
                Allowed delivery methods
              </span>
              <div className="flex flex-wrap gap-2">
                {(['courier', 'locker', 'pickup'] as DeliveryMethod[]).map((method) => {
                  const selected = deliveryMethods.includes(method);
                  return (
                    <button
                      key={method}
                      type="button"
                      onClick={() => toggleDeliveryMethod(method)}
                      className={`rounded-md border px-3 py-2 text-xs font-medium cursor-pointer transition-colors ${
                        selected
                          ? 'border-forest bg-forest-soft text-forest'
                          : 'border-line bg-surface text-ink-muted hover:text-ink'
                      }`}
                    >
                      {DELIVERY_METHOD_LABELS[method]}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="book-isbn-input"
                  className="mb-1 block text-xs font-medium text-ink"
                >
                  ISBN (optional)
                </label>
                <input
                  id="book-isbn-input"
                  type="text"
                  value={isbn}
                  onChange={(e) => setIsbn(e.target.value)}
                  className="h-10 w-full rounded-md border border-line bg-surface px-3 font-mono text-xs text-ink focus:border-forest"
                />
              </div>
              <div>
                <label
                  htmlFor="book-edition-input"
                  className="mb-1 block text-xs font-medium text-ink"
                >
                  Edition (optional)
                </label>
                <input
                  id="book-edition-input"
                  type="text"
                  value={edition}
                  onChange={(e) => setEdition(e.target.value)}
                  placeholder="4th Edition"
                  className="h-10 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink focus:border-forest"
                />
              </div>
              <div>
                <label
                  htmlFor="book-pages-input"
                  className="mb-1 block text-xs font-medium text-ink"
                >
                  Pages
                </label>
                <input
                  id="book-pages-input"
                  type="number"
                  min="1"
                  max="5000"
                  value={pages}
                  onChange={(e) => setPages(e.target.value)}
                  className="h-10 w-full rounded-md border border-line bg-surface px-3 font-mono text-sm tabular-nums text-ink focus:border-forest"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="book-condition-notes"
                className="mb-1 block text-xs font-medium text-ink"
              >
                Condition notes
              </label>
              <input
                id="book-condition-notes"
                type="text"
                value={conditionNotes}
                onChange={(e) => setConditionNotes(e.target.value)}
                placeholder="Any highlights, notes, or binding wear"
                className="h-10 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink focus:border-forest"
              />
            </div>

            <div>
              <label
                htmlFor="book-description"
                className="mb-1 block text-xs font-medium text-ink"
              >
                Description
              </label>
              <textarea
                id="book-description"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Who will find this book helpful?"
                className="w-full rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink focus:border-forest"
              />
            </div>

            {error && (
              <p className="text-xs font-medium text-crimson" role="alert">
                {error}
              </p>
            )}

            <div className="flex items-center justify-end gap-3 border-t border-line pt-4">
              <button
                type="button"
                onClick={onClose}
                className="rounded-md border border-line-strong px-4 py-2 text-sm font-medium text-ink cursor-pointer hover:bg-surface-muted"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-md bg-forest px-5 py-2 text-sm font-medium text-white cursor-pointer hover:bg-forest-hover disabled:opacity-60 whitespace-nowrap"
              >
                {submitting
                  ? 'Saving…'
                  : editingBook
                  ? 'Save changes'
                  : 'Publish book'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
