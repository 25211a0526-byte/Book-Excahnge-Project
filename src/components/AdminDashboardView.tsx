import { useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BookOpen,
  Check,
  Edit3,
  FolderPlus,
  Plus,
  RefreshCw,
  Settings as SettingsIcon,
  Shield,
  Trash2,
  Truck,
  Users,
  X,
} from 'lucide-react';
import {
  AdminSnapshot,
  BookApprovalStatus,
  BookCategory,
  BookCategoryRecord,
  DeliveryStage,
  FinePaymentStatus,
  PlatformSettings,
} from '../types';
import {
  DELIVERY_METHOD_LABELS,
  DELIVERY_STAGE_LABELS,
  formatInr,
  formatShortDate,
} from '../utils/storage';

type AdminTab =
  | 'overview'
  | 'students'
  | 'books'
  | 'categories'
  | 'orders'
  | 'fines'
  | 'settings';

interface AdminDashboardViewProps {
  admin: AdminSnapshot;
  categories: BookCategoryRecord[];
  settings: PlatformSettings;
  onApproveBook: (
    bookId: string,
    approvalStatus: BookApprovalStatus,
    rejectionReason?: string
  ) => Promise<void>;
  onDeleteBook: (bookId: string) => Promise<void>;
  onToggleStudentSuspend: (studentId: string, suspended: boolean) => Promise<void>;
  onCreateCategory: (payload: {
    name: string;
    group: BookCategory;
    description: string;
  }) => Promise<void>;
  onUpdateCategory: (
    id: string,
    payload: { name: string; group: BookCategory; description: string }
  ) => Promise<void>;
  onDeleteCategory: (id: string) => Promise<void>;
  onUpdateOrder: (
    orderId: string,
    payload: { nextStage?: string; deliveryPartner?: string; note?: string }
  ) => Promise<void>;
  onUpdateFineStatus: (
    fineId: string,
    paymentStatus: FinePaymentStatus
  ) => Promise<void>;
  onUpdateSettings: (payload: Partial<PlatformSettings>) => Promise<void>;
  onRunReminders: () => Promise<number>;
}

const ADMIN_TABS: { id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'Overview', icon: Shield },
  { id: 'students', label: 'Students', icon: Users },
  { id: 'books', label: 'Books', icon: BookOpen },
  { id: 'categories', label: 'Categories', icon: FolderPlus },
  { id: 'orders', label: 'Deliveries', icon: Truck },
  { id: 'fines', label: 'Fines', icon: AlertTriangle },
  { id: 'settings', label: 'Settings', icon: SettingsIcon },
];

export function AdminDashboardView({
  admin,
  categories,
  settings,
  onApproveBook,
  onDeleteBook,
  onToggleStudentSuspend,
  onCreateCategory,
  onUpdateCategory,
  onDeleteCategory,
  onUpdateOrder,
  onUpdateFineStatus,
  onUpdateSettings,
  onRunReminders,
}: AdminDashboardViewProps) {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [runningScan, setRunningScan] = useState(false);

  // Rejection input
  const [rejectingBookId, setRejectingBookId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  // Categories form
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [catName, setCatName] = useState('');
  const [catGroup, setCatGroup] = useState<BookCategory>('academic');
  const [catDesc, setCatDesc] = useState('');

  // Delivery partner & dispatch note edits
  const [partnerDrafts, setPartnerDrafts] = useState<Record<string, string>>({});
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});

  // Settings form
  const [formSettings, setFormSettings] = useState<PlatformSettings>(settings);

  const flash = (msg: string, isErr = false) => {
    if (isErr) {
      setErrorMsg(msg);
      setStatusMsg('');
    } else {
      setStatusMsg(msg);
      setErrorMsg('');
    }
  };

  const pendingBooksCount = admin.allBooks.filter((b) => b.approvalStatus === 'pending').length;
  const activeOrdersCount = admin.allOrders.filter(
    (o) => o.stage !== 'returned' && o.stage !== 'cancelled'
  ).length;
  const overdueOrdersCount = admin.allOrders.filter(
    (o) =>
      o.lateDays > 0 && o.stage !== 'returned' && o.stage !== 'cancelled'
  ).length;
  const pendingFinesTotal = admin.fines
    .filter((f) => f.paymentStatus === 'pending' || f.paymentStatus === 'marked_paid')
    .reduce((sum, f) => sum + f.amountInr, 0);

  const handleRunScan = async () => {
    setRunningScan(true);
    try {
      const count = await onRunReminders();
      flash(`Reminder & fine scan complete: ${count} new notification(s)/fine(s) generated.`);
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Scan failed.', true);
    } finally {
      setRunningScan(false);
    }
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) {
      flash('Enter a category name.', true);
      return;
    }
    try {
      if (editingCatId) {
        await onUpdateCategory(editingCatId, {
          name: catName.trim(),
          group: catGroup,
          description: catDesc.trim(),
        });
        flash('Category updated.');
      } else {
        await onCreateCategory({
          name: catName.trim(),
          group: catGroup,
          description: catDesc.trim(),
        });
        flash('Category created.');
      }
      setEditingCatId(null);
      setCatName('');
      setCatDesc('');
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Category update failed.', true);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await onUpdateSettings(formSettings);
      flash('College settings saved.');
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Failed to save settings.', true);
    }
  };

  return (
    <section className="mx-auto max-w-[1200px] px-6 py-10">
      <div className="flex flex-col gap-4 border-b border-line pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.08em] text-forest">
            Admin Console · {settings.collegeName}
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold tracking-[-0.02em] text-ink">
            Platform Management
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Manage students, book approvals, categories, deliveries, returns, late fines, and automated email alerts.
          </p>
        </div>
        <button
          type="button"
          onClick={handleRunScan}
          disabled={runningScan}
          className="inline-flex items-center gap-2 self-start rounded-md bg-forest px-4 py-2 text-sm font-medium text-white cursor-pointer hover:bg-forest-hover disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${runningScan ? 'animate-spin' : ''}`} />
          {runningScan ? 'Scanning...' : 'Run Reminder & Fine Scan'}
        </button>
      </div>

      {/* Tabs */}
      <div className="mt-6 flex flex-wrap gap-1 border-b border-line">
        {ADMIN_TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTab(t.id);
                setStatusMsg('');
                setErrorMsg('');
                if (t.id === 'settings') setFormSettings(settings);
              }}
              className={`relative inline-flex items-center gap-1.5 px-3.5 py-2.5 text-sm whitespace-nowrap cursor-pointer transition-colors ${
                active ? 'font-semibold text-ink' : 'font-medium text-ink-muted hover:text-ink'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
              {t.id === 'books' && pendingBooksCount > 0 && (
                <span className="font-mono text-xs text-amber-ink">({pendingBooksCount})</span>
              )}
              {active && (
                <span className="absolute inset-x-0 -bottom-px h-[2px] bg-forest" />
              )}
            </button>
          );
        })}
      </div>

      {(statusMsg || errorMsg) && (
        <div
          className={`mt-4 rounded-md border px-4 py-2.5 text-xs font-medium ${
            errorMsg
              ? 'border-crimson/30 bg-crimson/5 text-crimson'
              : 'border-forest/30 bg-forest-soft text-forest'
          }`}
        >
          {errorMsg || statusMsg}
        </div>
      )}

      {/* OVERVIEW */}
      {tab === 'overview' && (
        <div className="mt-6 space-y-6">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="rounded-md border border-line bg-surface p-5">
              <p className="font-mono text-xs uppercase text-ink-subtle">Students</p>
              <p className="mt-2 font-display text-3xl font-semibold text-ink tabular-nums">
                {admin.students.length}
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                {admin.students.filter((s) => s.emailVerified).length} email verified
              </p>
            </div>
            <div className="rounded-md border border-line bg-surface p-5">
              <p className="font-mono text-xs uppercase text-ink-subtle">Catalog Books</p>
              <p className="mt-2 font-display text-3xl font-semibold text-ink tabular-nums">
                {admin.allBooks.length}
              </p>
              <p className="mt-1 text-xs text-amber-ink">
                {pendingBooksCount} pending approval
              </p>
            </div>
            <div className="rounded-md border border-line bg-surface p-5">
              <p className="font-mono text-xs uppercase text-ink-subtle">Active Deliveries</p>
              <p className="mt-2 font-display text-3xl font-semibold text-ink tabular-nums">
                {activeOrdersCount}
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                Campus handovers in progress
              </p>
              {overdueOrdersCount > 0 && (
                <p className="mt-0.5 text-xs text-crimson">
                  {overdueOrdersCount} overdue now
                </p>
              )}
            </div>
            <div className="rounded-md border border-line bg-surface p-5">
              <p className="font-mono text-xs uppercase text-ink-subtle">Open Fines</p>
              <p className="mt-2 font-display text-3xl font-semibold text-ink tabular-nums">
                {formatInr(pendingFinesTotal)}
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                Rate: ₹{settings.fineRatePerDay}/late day
              </p>
            </div>
          </div>

          <div className="rounded-md border border-line bg-surface">
            <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
                <Bell className="h-4 w-4 text-forest" />
                Recent Notification & Email Outbox Log
              </h2>
              <span className="font-mono text-[11px] text-ink-subtle">
                Simulated SMTP preview
              </span>
            </div>
            <div className="divide-y divide-line max-h-[340px] overflow-y-auto">
              {admin.emailLog.length === 0 ? (
                <p className="px-5 py-8 text-center text-xs text-ink-subtle">
                  No logged notifications yet.
                </p>
              ) : (
                admin.emailLog.slice(0, 20).map((n) => (
                  <div key={n.id} className="flex flex-col gap-1 px-5 py-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-ink">{n.title}</p>
                      <p className="text-xs text-ink-muted">{n.body}</p>
                      <p className="mt-0.5 font-mono text-[10px] text-ink-subtle">
                        To: {n.recipientEmail} · Subject: {n.emailSubject}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono text-[10px] text-ink-subtle">
                      {formatShortDate(n.createdAt)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* STUDENTS */}
      {tab === 'students' && (
        <div className="mt-6 overflow-x-auto rounded-md border border-line bg-surface">
          <table className="w-full min-w-[720px] text-left text-xs">
            <thead className="border-b border-line bg-surface-muted font-mono uppercase text-[11px] text-ink-subtle">
              <tr>
                <th className="px-4 py-3 font-medium">Student</th>
                <th className="px-4 py-3 font-medium">Roll No.</th>
                <th className="px-4 py-3 font-medium">Department</th>
                <th className="px-4 py-3 font-medium">Email Status</th>
                <th className="px-4 py-3 font-medium">Books / Borrows</th>
                <th className="px-4 py-3 font-medium">Open Fines</th>
                <th className="px-4 py-3 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {admin.students.map((s) => (
                <tr key={s.id} className="hover:bg-surface-muted/50">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-ink">{s.name}</p>
                    <p className="text-ink-subtle">{s.email}</p>
                  </td>
                  <td className="px-4 py-3 font-mono text-ink-muted">
                    {s.rollNumber || '—'}
                  </td>
                  <td className="px-4 py-3 text-ink-muted">{s.department}</td>
                  <td className="px-4 py-3 font-mono text-[11px]">
                    {s.suspended ? (
                      <span className="text-crimson font-semibold">Suspended</span>
                    ) : s.emailVerified ? (
                      <span className="text-forest">Verified</span>
                    ) : (
                      <span className="text-amber-ink">Unverified</span>
                    )}
                  </td>
                  <td className="px-4 py-3 font-mono text-ink-muted tabular-nums">
                    {s.uploadedBooksCount} / {s.activeBorrowsCount}
                  </td>
                  <td className="px-4 py-3 font-mono text-ink tabular-nums">
                    {formatInr(s.pendingFinesInr)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {!s.isCommunityProfile && (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await onToggleStudentSuspend(s.id, !s.suspended);
                            flash(s.suspended ? `Reactivated ${s.name}.` : `Suspended ${s.name}.`);
                          } catch (err) {
                            flash(err instanceof Error ? err.message : 'Action failed.', true);
                          }
                        }}
                        className={`rounded-md border px-3 py-1 text-xs font-medium cursor-pointer ${
                          s.suspended
                            ? 'border-forest text-forest hover:bg-forest-soft'
                            : 'border-crimson/40 text-crimson hover:bg-crimson/5'
                        }`}
                      >
                        {s.suspended ? 'Reactivate' : 'Suspend'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* BOOKS */}
      {tab === 'books' && (
        <div className="mt-6 space-y-4">
          <div className="overflow-x-auto rounded-md border border-line bg-surface">
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead className="border-b border-line bg-surface-muted font-mono uppercase text-[11px] text-ink-subtle">
                <tr>
                  <th className="px-4 py-3 font-medium">Title / Author</th>
                  <th className="px-4 py-3 font-medium">Category</th>
                  <th className="px-4 py-3 font-medium">Owner</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Approval</th>
                  <th className="px-4 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {admin.allBooks.map((b) => (
                  <tr key={b.id} className="hover:bg-surface-muted/50">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-ink">{b.title}</p>
                      <p className="text-ink-subtle">{b.author} · {b.condition}</p>
                    </td>
                    <td className="px-4 py-3 text-ink-muted">{b.genre}</td>
                    <td className="px-4 py-3 text-ink-muted">{b.ownerName}</td>
                    <td className="px-4 py-3 font-mono text-[11px] uppercase text-ink-muted">
                      {b.status}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] uppercase">
                      <span
                        className={
                          b.approvalStatus === 'approved'
                            ? 'text-forest'
                            : b.approvalStatus === 'rejected'
                            ? 'text-crimson'
                            : 'text-amber-ink font-semibold'
                        }
                      >
                        {b.approvalStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {b.approvalStatus !== 'approved' && (
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await onApproveBook(b.id, 'approved');
                                flash(`Approved "${b.title}".`);
                              } catch (err) {
                                flash(err instanceof Error ? err.message : 'Approval failed.', true);
                              }
                            }}
                            className="inline-flex items-center gap-1 rounded-md border border-forest/40 px-2.5 py-1 text-[11px] font-medium text-forest cursor-pointer hover:bg-forest-soft"
                          >
                            <Check className="h-3 w-3" />
                            Approve
                          </button>
                        )}
                        {b.approvalStatus !== 'rejected' && (
                          <button
                            type="button"
                            onClick={() => {
                              setRejectingBookId(b.id);
                              setRejectReason('');
                            }}
                            className="inline-flex items-center gap-1 rounded-md border border-amber-ink/40 px-2.5 py-1 text-[11px] font-medium text-amber-ink cursor-pointer hover:bg-surface-muted"
                          >
                            <X className="h-3 w-3" />
                            Reject
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await onDeleteBook(b.id);
                              flash(`Removed "${b.title}".`);
                            } catch (err) {
                              flash(err instanceof Error ? err.message : 'Delete failed.', true);
                            }
                          }}
                          aria-label={`Delete ${b.title}`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-line text-ink-subtle cursor-pointer hover:border-crimson/40 hover:text-crimson"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {rejectingBookId && (
            <div className="rounded-md border border-line-strong bg-surface p-4 space-y-3">
              <p className="text-xs font-semibold text-ink">
                Reject listing reason
              </p>
              <input
                type="text"
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="e.g., Missing clear cover photo or incorrect category"
                className="w-full rounded-md border border-line-strong bg-surface px-3 py-2 text-sm text-ink focus:border-forest focus:outline-none"
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await onApproveBook(
                        rejectingBookId,
                        'rejected',
                        rejectReason.trim() || undefined
                      );
                      setRejectingBookId(null);
                      flash('Listing rejected and owner notified.');
                    } catch (err) {
                      flash(err instanceof Error ? err.message : 'Rejection failed.', true);
                    }
                  }}
                  className="rounded-md bg-crimson px-3.5 py-1.5 text-xs font-medium text-white cursor-pointer"
                >
                  Confirm Reject
                </button>
                <button
                  type="button"
                  onClick={() => setRejectingBookId(null)}
                  className="rounded-md border border-line px-3.5 py-1.5 text-xs font-medium text-ink-muted cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* CATEGORIES */}
      {tab === 'categories' && (
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
          <form
            onSubmit={handleSaveCategory}
            className="rounded-md border border-line bg-surface p-5 space-y-4 h-fit"
          >
            <h2 className="text-sm font-semibold text-ink flex items-center gap-2">
              <Plus className="h-4 w-4 text-forest" />
              {editingCatId ? 'Edit Category' : 'Add Category'}
            </h2>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-ink">Name</label>
              <input
                type="text"
                required
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="e.g., Robotics & AI"
                className="w-full rounded-md border border-line-strong bg-surface px-3 py-2 text-sm text-ink focus:border-forest focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-ink">Group</label>
              <select
                value={catGroup}
                onChange={(e) => setCatGroup(e.target.value as BookCategory)}
                className="w-full rounded-md border border-line-strong bg-surface px-3 py-2 text-sm text-ink focus:border-forest focus:outline-none"
              >
                <option value="academic">Academic</option>
                <option value="non_academic">Non-Academic</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-ink">Description</label>
              <textarea
                rows={2}
                value={catDesc}
                onChange={(e) => setCatDesc(e.target.value)}
                placeholder="Short summary of subjects in this category"
                className="w-full rounded-md border border-line-strong bg-surface px-3 py-2 text-sm text-ink focus:border-forest focus:outline-none"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                className="rounded-md bg-forest px-4 py-2 text-xs font-medium text-white cursor-pointer hover:bg-forest-hover"
              >
                {editingCatId ? 'Save Changes' : 'Add Category'}
              </button>
              {editingCatId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingCatId(null);
                    setCatName('');
                    setCatDesc('');
                  }}
                  className="rounded-md border border-line px-3 py-2 text-xs text-ink-muted cursor-pointer"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="lg:col-span-2 divide-y divide-line rounded-md border border-line bg-surface">
            {categories.map((cat) => (
              <div
                key={cat.id}
                className="flex items-start justify-between gap-4 px-5 py-3.5"
              >
                <div>
                  <p className="text-sm font-semibold text-ink">{cat.name}</p>
                  <p className="font-mono text-[10px] uppercase text-forest">
                    {cat.group === 'academic' ? 'Academic' : 'Non-Academic'}
                  </p>
                  {cat.description && (
                    <p className="mt-1 text-xs text-ink-muted">{cat.description}</p>
                  )}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCatId(cat.id);
                      setCatName(cat.name);
                      setCatGroup(cat.group);
                      setCatDesc(cat.description);
                    }}
                    aria-label={`Edit ${cat.name}`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-line text-ink-muted cursor-pointer hover:border-forest hover:text-forest"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await onDeleteCategory(cat.id);
                        flash(`Deleted "${cat.name}".`);
                      } catch (err) {
                        flash(err instanceof Error ? err.message : 'Delete failed.', true);
                      }
                    }}
                    aria-label={`Delete ${cat.name}`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-line text-ink-subtle cursor-pointer hover:border-crimson/40 hover:text-crimson"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* DELIVERIES */}
      {tab === 'orders' && (
        <div className="mt-6 space-y-4">
          <div className="flex flex-col gap-2 rounded-md border border-forest/25 bg-forest-soft/60 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-semibold text-forest">
                Campus delivery dispatch &amp; volunteer coordination
              </p>
              <p className="mt-0.5 text-xs text-ink-muted">
                Assign a student volunteer or campus runner, update delivery status, and add dispatch notes.
              </p>
            </div>
            <span className="shrink-0 font-mono text-xs font-semibold text-forest">
              {admin.allOrders.length} total
            </span>
          </div>

          <div className="overflow-x-auto rounded-md border border-line bg-surface">
            <table className="w-full min-w-[920px] text-left text-xs">
              <thead className="border-b border-line bg-surface-muted font-mono uppercase text-[11px] text-ink-subtle">
                <tr>
                  <th className="px-4 py-3 font-medium">Tracking / Book</th>
                  <th className="px-4 py-3 font-medium">From → To &amp; Contact</th>
                  <th className="px-4 py-3 font-medium">Method / Route</th>
                  <th className="px-4 py-3 font-medium">Due / Late</th>
                  <th className="px-4 py-3 font-medium">Volunteer / Dispatch Note</th>
                  <th className="px-4 py-3 font-medium text-right">Stage &amp; Update</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {admin.allOrders.map((o) => {
                  const draftPartner = partnerDrafts[o.id] ?? o.deliveryPartner ?? '';
                  const draftNote = noteDrafts[o.id] ?? '';
                  return (
                    <tr key={o.id} className="align-top hover:bg-surface-muted/50">
                      <td className="px-4 py-3">
                        <p className="font-mono text-[11px] text-forest">{o.trackingCode}</p>
                        <p className="font-semibold text-ink">{o.bookTitle}</p>
                        <p className="mt-0.5 font-mono text-[10px] text-ink-subtle">
                          OTP: {o.handoverOtp} / Return: {o.returnOtp}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-ink-muted">
                        <p>
                          <span className="font-medium text-ink">{o.lenderName}</span> →{' '}
                          <span className="font-medium text-ink">{o.borrowerName}</span>
                        </p>
                        <p className="mt-0.5 text-[11px] text-ink-subtle">{o.deliveryAddress}</p>
                        {o.recipientPhone && (
                          <p className="mt-0.5 font-mono text-[10px] text-ink-subtle">
                            Tel: {o.recipientPhone}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-ink-muted">{DELIVERY_METHOD_LABELS[o.deliveryMethod]}</p>
                        <p className="mt-0.5 font-mono text-[11px] text-ink-subtle">
                          {o.distanceKm.toFixed(1)} km route
                        </p>
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px]">
                        <p className="text-ink-muted">{formatShortDate(o.dueDate)}</p>
                        {o.lateDays > 0 && (
                          <p className="text-crimson font-semibold">
                            {o.lateDays}d late · {formatInr(o.fineAmountInr)}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 space-y-1.5">
                        <input
                          type="text"
                          value={draftPartner}
                          onChange={(e) =>
                            setPartnerDrafts((prev) => ({ ...prev, [o.id]: e.target.value }))
                          }
                          placeholder="Assign volunteer / runner"
                          aria-label={`Volunteer for ${o.trackingCode}`}
                          className="w-44 rounded-md border border-line bg-surface px-2 py-1 text-xs text-ink focus:border-forest focus:outline-none"
                        />
                        <input
                          type="text"
                          value={draftNote}
                          onChange={(e) =>
                            setNoteDrafts((prev) => ({ ...prev, [o.id]: e.target.value }))
                          }
                          placeholder="Optional dispatch note"
                          aria-label={`Dispatch note for ${o.trackingCode}`}
                          className="w-44 rounded-md border border-line bg-surface px-2 py-1 text-xs text-ink focus:border-forest focus:outline-none"
                        />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex flex-col items-end gap-1.5">
                          <span className="font-mono text-[10px] uppercase text-ink-subtle">
                            {DELIVERY_STAGE_LABELS[o.stage]}
                          </span>
                          <div className="inline-flex items-center gap-1.5">
                            <select
                              value={o.stage}
                              onChange={async (e) => {
                                try {
                                  await onUpdateOrder(o.id, {
                                    nextStage: e.target.value as DeliveryStage,
                                    deliveryPartner: draftPartner,
                                    note: draftNote.trim() || undefined,
                                  });
                                  setNoteDrafts((prev) => ({ ...prev, [o.id]: '' }));
                                  flash(`Delivery ${o.trackingCode} updated.`);
                                } catch (err) {
                                  flash(err instanceof Error ? err.message : 'Update failed.', true);
                                }
                              }}
                              aria-label={`Stage for ${o.trackingCode}`}
                              className="rounded-md border border-line bg-surface px-2 py-1 text-xs text-ink focus:border-forest focus:outline-none"
                            >
                              {(Object.keys(DELIVERY_STAGE_LABELS) as DeliveryStage[]).map((st) => (
                                <option key={st} value={st}>
                                  {DELIVERY_STAGE_LABELS[st]}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await onUpdateOrder(o.id, {
                                    deliveryPartner: draftPartner,
                                    note: draftNote.trim() || undefined,
                                  });
                                  setNoteDrafts((prev) => ({ ...prev, [o.id]: '' }));
                                  flash(`Saved delivery update for ${o.trackingCode}.`);
                                } catch (err) {
                                  flash(err instanceof Error ? err.message : 'Save failed.', true);
                                }
                              }}
                              className="rounded-md border border-forest/40 px-2.5 py-1 text-[11px] font-medium text-forest cursor-pointer hover:bg-forest-soft"
                            >
                              Save
                            </button>
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {admin.allOrders.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-ink-subtle">
                      No campus deliveries logged yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* FINES */}
      {tab === 'fines' && (
        <div className="mt-6 overflow-x-auto rounded-md border border-line bg-surface">
          <table className="w-full min-w-[720px] text-left text-xs">
            <thead className="border-b border-line bg-surface-muted font-mono uppercase text-[11px] text-ink-subtle">
              <tr>
                <th className="px-4 py-3 font-medium">Student / Book</th>
                <th className="px-4 py-3 font-medium">Late Days</th>
                <th className="px-4 py-3 font-medium">Amount</th>
                <th className="px-4 py-3 font-medium">Payment Ref</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {admin.fines.map((f) => (
                <tr key={f.id} className="hover:bg-surface-muted/50">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-ink">{f.studentName}</p>
                    <p className="text-ink-subtle">
                      {f.bookTitle} ({f.trackingCode})
                    </p>
                  </td>
                  <td className="px-4 py-3 font-mono tabular-nums text-crimson">
                    {f.lateDays}d (₹{f.ratePerDay}/d)
                  </td>
                  <td className="px-4 py-3 font-mono font-semibold tabular-nums text-ink">
                    {formatInr(f.amountInr)}
                  </td>
                  <td className="px-4 py-3 font-mono text-ink-muted">
                    {f.paymentRef || '—'}
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] uppercase">
                    <span
                      className={
                        f.paymentStatus === 'verified' || f.paymentStatus === 'waived'
                          ? 'text-forest'
                          : f.paymentStatus === 'marked_paid'
                          ? 'text-amber-ink font-semibold'
                          : 'text-crimson'
                      }
                    >
                      {f.paymentStatus.replace('_', ' ')}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex gap-1.5">
                      {f.paymentStatus !== 'verified' && (
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await onUpdateFineStatus(f.id, 'verified');
                              flash(`Fine for ${f.studentName} marked verified.`);
                            } catch (err) {
                              flash(err instanceof Error ? err.message : 'Update failed.', true);
                            }
                          }}
                          className="rounded-md border border-forest/40 px-2.5 py-1 text-[11px] font-medium text-forest cursor-pointer hover:bg-forest-soft"
                        >
                          Verify Paid
                        </button>
                      )}
                      {f.paymentStatus !== 'waived' && (
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await onUpdateFineStatus(f.id, 'waived');
                              flash(`Fine for ${f.studentName} waived.`);
                            } catch (err) {
                              flash(err instanceof Error ? err.message : 'Update failed.', true);
                            }
                          }}
                          className="rounded-md border border-line px-2.5 py-1 text-[11px] font-medium text-ink-muted cursor-pointer hover:border-line-strong"
                        >
                          Waive
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {admin.fines.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-ink-subtle">
                    No late fines recorded. Click &ldquo;Run Reminder &amp; Fine Scan&rdquo; to evaluate overdue books.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* SETTINGS */}
      {tab === 'settings' && (
        <form
          onSubmit={handleSaveSettings}
          className="mt-6 max-w-[640px] rounded-md border border-line bg-surface p-6 space-y-5"
        >
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-ink">College / Platform Name</label>
            <input
              type="text"
              value={formSettings.collegeName}
              onChange={(e) =>
                setFormSettings((s) => ({ ...s, collegeName: e.target.value }))
              }
              className="w-full rounded-md border border-line-strong bg-surface px-3 py-2 text-sm text-ink focus:border-forest focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-ink">
              Official College Email Domain
            </label>
            <input
              type="text"
              value={formSettings.allowedEmailDomain}
              onChange={(e) =>
                setFormSettings((s) => ({
                  ...s,
                  allowedEmailDomain: e.target.value.replace(/^@/, ''),
                }))
              }
              placeholder="bvrit.ac.in"
              className="w-full rounded-md border border-line-strong bg-surface px-3 py-2 text-sm font-mono text-ink focus:border-forest focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-ink">
                Default Borrow Days
              </label>
              <input
                type="number"
                min={1}
                max={90}
                value={formSettings.defaultBorrowDays}
                onChange={(e) =>
                  setFormSettings((s) => ({
                    ...s,
                    defaultBorrowDays: Number(e.target.value) || 15,
                  }))
                }
                className="w-full rounded-md border border-line-strong bg-surface px-3 py-2 text-sm font-mono text-ink focus:border-forest focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-ink">
                Late Fine per Day (₹)
              </label>
              <input
                type="number"
                min={0}
                max={500}
                value={formSettings.fineRatePerDay}
                onChange={(e) =>
                  setFormSettings((s) => ({
                    ...s,
                    fineRatePerDay: Number(e.target.value) || 0,
                  }))
                }
                className="w-full rounded-md border border-line-strong bg-surface px-3 py-2 text-sm font-mono text-ink focus:border-forest focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-3 border-t border-line pt-4">
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={formSettings.enforceEmailDomain}
                onChange={(e) =>
                  setFormSettings((s) => ({
                    ...s,
                    enforceEmailDomain: e.target.checked,
                  }))
                }
                className="mt-1 accent-forest"
              />
              <div>
                <p className="text-sm font-medium text-ink">
                  Enforce college email domain on registration
                </p>
                <p className="text-xs text-ink-muted">
                  Only students with @{formSettings.allowedEmailDomain} addresses can register.
                </p>
              </div>
            </label>

            <label className="flex items-start gap-3">
              <input
                type="checkbox"
                checked
                disabled
                className="mt-1 accent-forest opacity-80"
              />
              <div>
                <p className="text-sm font-medium text-ink">
                  Admin approval required for all student book uploads (always enabled)
                </p>
                <p className="text-xs text-ink-muted">
                  New and edited student books stay hidden from Explore and cannot be added to cart or requested until approved in the Books tab.
                </p>
              </div>
            </label>
          </div>

          <button
            type="submit"
            className="rounded-md bg-forest px-5 py-2.5 text-sm font-medium text-white cursor-pointer hover:bg-forest-hover"
          >
            Save College Settings
          </button>
        </form>
      )}
    </section>
  );
}
