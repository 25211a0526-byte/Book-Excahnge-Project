import { FormEvent, useEffect, useMemo, useState } from 'react';
import { MessageSquare, Search, Send, Star, UserPlus, Users } from 'lucide-react';
import {
  Book,
  DirectMessage,
  StudentConnection,
  StudentProfile,
  StudyStage,
  UserProfile,
} from '../types';
import {
  DEPARTMENTS,
  formatTimeShort,
  STUDY_STAGE_LABELS,
  STUDY_STAGE_OPTIONS,
} from '../utils/storage';

interface StudentsViewProps {
  currentUser: UserProfile | null;
  students: StudentProfile[];
  books: Book[];
  connections: StudentConnection[];
  messages: DirectMessage[];
  initialPeerId?: string | null;
  onRequireAuth: (message: string) => void;
  onConnect: (targetUserId: string) => void;
  onRespondConnection: (connectionId: string, decision: 'accept' | 'decline') => void;
  onSendMessage: (toUserId: string, body: string) => Promise<void>;
  onSelectBook: (book: Book) => void;
}

type TabKey = 'directory' | 'connections' | 'messages';

export function StudentsView({
  currentUser,
  students,
  books,
  connections,
  messages,
  initialPeerId,
  onRequireAuth,
  onConnect,
  onRespondConnection,
  onSendMessage,
  onSelectBook,
}: StudentsViewProps) {
  const [tab, setTab] = useState<TabKey>('directory');
  const [query, setQuery] = useState('');
  const [deptFilter, setDeptFilter] = useState('All');
  const [stageFilter, setStageFilter] = useState<'all' | StudyStage>('all');
  const [activePeerId, setActivePeerId] = useState<string | null>(
    initialPeerId ?? null
  );
  const [draftMsg, setDraftMsg] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!initialPeerId) return;
    setActivePeerId(initialPeerId);
    setTab('messages');
  }, [initialPeerId]);

  const booksByOwner = useMemo(() => {
    const map = new Map<string, Book[]>();
    for (const b of books) {
      if (b.status === 'paused') continue;
      const list = map.get(b.ownerId) ?? [];
      list.push(b);
      map.set(b.ownerId, list);
    }
    return map;
  }, [books]);

  const connectionByPeer = useMemo(() => {
    const map = new Map<string, StudentConnection>();
    for (const c of connections) {
      map.set(c.peerId, c);
    }
    return map;
  }, [connections]);

  const acceptedConnections = connections.filter((c) => c.status === 'accepted');
  const incomingPending = connections.filter(
    (c) => c.status === 'pending' && c.direction === 'incoming'
  );

  const filteredStudents = useMemo(() => {
    const q = query.trim().toLowerCase();
    return students.filter((s) => {
      if (deptFilter !== 'All' && s.department !== deptFilter) return false;
      if (stageFilter !== 'all' && s.studyStage !== stageFilter) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.department.toLowerCase().includes(q) ||
        s.neighborhood.toLowerCase().includes(q) ||
        s.bio.toLowerCase().includes(q) ||
        s.interests.some((i) => i.toLowerCase().includes(q))
      );
    });
  }, [students, deptFilter, stageFilter, query]);

  const activeThreadPeer = useMemo(() => {
    if (activePeerId) {
      return students.find((s) => s.id === activePeerId) ?? null;
    }
    if (acceptedConnections.length > 0) {
      return (
        students.find((s) => s.id === acceptedConnections[0].peerId) ?? null
      );
    }
    return null;
  }, [activePeerId, students, acceptedConnections]);

  const activeMessages = useMemo(() => {
    if (!currentUser || !activeThreadPeer) return [];
    return messages.filter(
      (m) =>
        (m.fromUserId === currentUser.id && m.toUserId === activeThreadPeer.id) ||
        (m.fromUserId === activeThreadPeer.id && m.toUserId === currentUser.id)
    );
  }, [messages, currentUser, activeThreadPeer]);

  const handleOpenChat = (peerId: string) => {
    if (!currentUser) {
      onRequireAuth('Sign in to connect and message other students.');
      return;
    }
    setActivePeerId(peerId);
    setTab('messages');
  };

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    if (!currentUser || !activeThreadPeer || !draftMsg.trim()) return;
    setSending(true);
    try {
      await onSendMessage(activeThreadPeer.id, draftMsg.trim());
      setDraftMsg('');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1200px] px-6 py-10 lg:py-12">
      <div className="flex flex-col gap-5 border-b border-line pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-display text-3xl font-normal tracking-[-0.02em] text-ink">
            Students &amp; Connections
          </h1>
          <p className="mt-1.5 text-sm text-ink-muted">
            Find students across departments sharing academic textbooks and non-academic
            reads, connect directly, and coordinate swaps.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Student network views"
          className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-surface-muted p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'directory'}
            onClick={() => setTab('directory')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
              tab === 'directory'
                ? 'bg-surface text-ink shadow-xs'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            Directory
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'connections'}
            onClick={() => setTab('connections')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
              tab === 'connections'
                ? 'bg-surface text-ink shadow-xs'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            My Connections{' '}
            <span className="ml-1 font-mono tabular-nums text-ink-subtle">
              {acceptedConnections.length + incomingPending.length}
            </span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'messages'}
            onClick={() => setTab('messages')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
              tab === 'messages'
                ? 'bg-surface text-ink shadow-xs'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            Messages
          </button>
        </div>
      </div>

      {/* Directory Tab */}
      {tab === 'directory' && (
        <div className="mt-6">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
            <div className="relative sm:col-span-5">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-subtle"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search students by name, subject, hostel…"
                aria-label="Search students"
                className="h-10 w-full rounded-md border border-line bg-surface pl-10 pr-4 text-sm text-ink placeholder:text-ink-subtle focus:border-forest"
              />
            </div>
            <div className="sm:col-span-4">
              <select
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value)}
                aria-label="Filter by department"
                className="h-10 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink focus:border-forest"
              >
                <option value="All">All departments</option>
                {DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-3">
              <select
                value={stageFilter}
                onChange={(e) => setStageFilter(e.target.value as 'all' | StudyStage)}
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
          </div>

          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
            {filteredStudents.map((student) => {
              const studentBooks = booksByOwner.get(student.id) ?? [];
              const academicCount = studentBooks.filter(
                (b) => b.category === 'academic'
              ).length;
              const nonAcademicCount = studentBooks.filter(
                (b) => b.category === 'non_academic'
              ).length;
              const conn = connectionByPeer.get(student.id);

              return (
                <article
                  key={student.id}
                  className="flex flex-col justify-between rounded-lg border border-line bg-surface p-6"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <h2 className="font-display text-xl font-normal text-ink">
                          {student.name}
                        </h2>
                        <p className="mt-0.5 text-xs text-ink-muted">
                          {student.department}
                          <span className="mx-1.5" aria-hidden="true">
                            ·
                          </span>
                          {student.year}
                        </p>
                        <p className="mt-1 text-[11px] text-ink-subtle">
                          {STUDY_STAGE_LABELS[student.studyStage]}
                        </p>
                      </div>
                      <span className="text-xs text-ink-subtle whitespace-nowrap">
                        {student.neighborhood}
                      </span>
                    </div>

                    <p className="text-sm leading-relaxed text-ink-muted">
                      {student.bio}
                    </p>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-subtle">
                      <span className="font-mono tabular-nums text-ink">
                        {academicCount} academic
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums text-ink">
                        {nonAcademicCount} non-academic
                      </span>
                      {(student.ratingCount > 0 || student.completedReturns > 0) && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 font-mono text-[11px] tabular-nums text-ink">
                            {student.ratingCount > 0 && (
                              <>
                                <Star className="h-3 w-3 fill-amber-ink text-amber-ink" aria-hidden="true" />
                                {student.ratingAvg.toFixed(1)}
                              </>
                            )}
                            {student.completedReturns > 0 && (
                              <span className="text-ink-muted">
                                ({student.onTimeReturns}/{student.completedReturns} on-time)
                              </span>
                            )}
                          </span>
                        </>
                      )}
                      {student.interests.length > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{student.interests.join(', ')}</span>
                        </>
                      )}
                    </div>

                    {studentBooks.length > 0 && (
                      <div className="border-t border-line pt-3">
                        <p className="mb-1.5 text-[11px] font-medium text-ink-subtle">
                          Books on shelf
                        </p>
                        <div className="flex flex-col gap-1">
                          {studentBooks.slice(0, 3).map((b) => (
                            <button
                              key={b.id}
                              type="button"
                              onClick={() => onSelectBook(b)}
                              className="flex items-baseline justify-between gap-3 text-left text-xs text-ink hover:text-forest cursor-pointer"
                            >
                              <span className="truncate font-medium">{b.title}</span>
                              <span className="shrink-0 text-ink-subtle">
                                {b.category === 'academic'
                                  ? b.semester || 'Academic'
                                  : 'Non-academic'}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="mt-5 flex flex-wrap items-center gap-2.5 border-t border-line pt-4">
                    {conn?.status === 'accepted' ? (
                      <>
                        <span className="text-xs font-medium text-forest">
                          Connected
                        </span>
                        <button
                          type="button"
                          onClick={() => handleOpenChat(student.id)}
                          className="ml-auto inline-flex items-center gap-1.5 rounded-md bg-forest px-3.5 py-2 text-xs font-medium text-white cursor-pointer hover:bg-forest-hover whitespace-nowrap"
                        >
                          <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                          Message
                        </button>
                      </>
                    ) : conn?.status === 'pending' && conn.direction === 'outgoing' ? (
                      <span className="text-xs font-medium text-amber-ink">
                        Connection request sent
                      </span>
                    ) : conn?.status === 'pending' && conn.direction === 'incoming' ? (
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="text-xs font-medium text-amber-ink">
                          Wants to connect
                        </span>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => onRespondConnection(conn.id, 'accept')}
                            className="rounded-md bg-forest px-3 py-1.5 text-xs font-medium text-white cursor-pointer hover:bg-forest-hover"
                          >
                            Accept
                          </button>
                          <button
                            type="button"
                            onClick={() => onRespondConnection(conn.id, 'decline')}
                            className="rounded-md border border-line-strong px-3 py-1.5 text-xs font-medium text-ink cursor-pointer hover:bg-surface-muted"
                          >
                            Decline
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            if (!currentUser) {
                              onRequireAuth(
                                'Sign in or create a student account to connect.'
                              );
                              return;
                            }
                            onConnect(student.id);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-md bg-forest px-3.5 py-2 text-xs font-medium text-white cursor-pointer hover:bg-forest-hover whitespace-nowrap"
                        >
                          <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                          Connect
                        </button>
                        {student.isCommunityProfile && (
                          <button
                            type="button"
                            onClick={() => handleOpenChat(student.id)}
                            className="inline-flex items-center gap-1.5 rounded-md border border-line-strong px-3.5 py-2 text-xs font-medium text-ink cursor-pointer hover:bg-surface-muted whitespace-nowrap"
                          >
                            <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                            Send message
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* Connections Tab */}
      {tab === 'connections' && (
        <div className="mt-8 space-y-8">
          {!currentUser ? (
            <div className="rounded-lg border border-line bg-surface px-6 py-16 text-center">
              <Users className="mx-auto h-6 w-6 text-ink-subtle" aria-hidden="true" />
              <h2 className="mt-3 font-display text-xl text-ink">
                Sign in to view your connections
              </h2>
              <p className="mt-1.5 text-sm text-ink-muted">
                Build a study circle across departments to lend books and message peers.
              </p>
              <button
                type="button"
                onClick={() =>
                  onRequireAuth('Sign in to manage your student connections.')
                }
                className="mt-6 rounded-md bg-forest px-4 py-2 text-sm font-medium text-white cursor-pointer hover:bg-forest-hover"
              >
                Sign in
              </button>
            </div>
          ) : (
            <>
              {incomingPending.length > 0 && (
                <div className="space-y-3">
                  <h2 className="text-sm font-semibold text-ink">
                    Incoming connection requests
                  </h2>
                  <div className="divide-y divide-line rounded-lg border border-line bg-surface">
                    {incomingPending.map((c) => (
                      <div
                        key={c.id}
                        className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div>
                          <p className="font-medium text-ink">{c.peerName}</p>
                          <p className="text-xs text-ink-muted">
                            {c.peerDepartment}
                            {c.peerYear ? ` · ${c.peerYear}` : ''}
                            {c.peerNeighborhood ? ` · ${c.peerNeighborhood}` : ''}
                          </p>
                          {c.note && (
                            <p className="mt-1 text-xs italic text-ink-subtle">
                              “{c.note}”
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onRespondConnection(c.id, 'accept')}
                            className="rounded-md bg-forest px-4 py-2 text-xs font-medium text-white cursor-pointer hover:bg-forest-hover"
                          >
                            Accept
                          </button>
                          <button
                            type="button"
                            onClick={() => onRespondConnection(c.id, 'decline')}
                            className="rounded-md border border-line-strong px-4 py-2 text-xs font-medium text-ink cursor-pointer hover:bg-surface-muted"
                          >
                            Decline
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-3">
                <h2 className="text-sm font-semibold text-ink">
                  Connected students ({acceptedConnections.length})
                </h2>
                {acceptedConnections.length === 0 ? (
                  <div className="rounded-lg border border-line bg-surface px-6 py-12 text-center">
                    <p className="text-sm text-ink-muted">
                      No connections yet. Browse the directory to connect with students
                      in your department or hostel.
                    </p>
                    <button
                      type="button"
                      onClick={() => setTab('directory')}
                      className="mt-4 rounded-md border border-line-strong px-4 py-2 text-xs font-medium text-ink cursor-pointer hover:bg-surface-muted"
                    >
                      Open directory
                    </button>
                  </div>
                ) : (
                  <div className="divide-y divide-line rounded-lg border border-line bg-surface">
                    {acceptedConnections.map((c) => (
                      <div
                        key={c.id}
                        className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div>
                          <p className="font-display text-lg text-ink">{c.peerName}</p>
                          <p className="text-xs text-ink-muted">
                            {c.peerDepartment}
                            {c.peerYear ? ` · ${c.peerYear}` : ''}
                            {c.peerNeighborhood ? ` · ${c.peerNeighborhood}` : ''}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleOpenChat(c.peerId)}
                          className="inline-flex items-center gap-1.5 rounded-md border border-forest bg-forest-soft px-3.5 py-2 text-xs font-medium text-forest cursor-pointer hover:bg-forest hover:text-white transition-colors whitespace-nowrap"
                        >
                          <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                          Open messages
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* Messages Tab */}
      {tab === 'messages' && (
        <div className="mt-8">
          {!currentUser ? (
            <div className="rounded-lg border border-line bg-surface px-6 py-16 text-center">
              <MessageSquare
                className="mx-auto h-6 w-6 text-ink-subtle"
                aria-hidden="true"
              />
              <h2 className="mt-3 font-display text-xl text-ink">
                Sign in to message students
              </h2>
              <p className="mt-1.5 text-sm text-ink-muted">
                Coordinate study book handovers, semester swaps, and return times directly
                with connected peers.
              </p>
              <button
                type="button"
                onClick={() => onRequireAuth('Sign in to send direct messages.')}
                className="mt-6 rounded-md bg-forest px-4 py-2 text-sm font-medium text-white cursor-pointer hover:bg-forest-hover"
              >
                Sign in
              </button>
            </div>
          ) : (
            <div className="grid min-h-[440px] grid-cols-1 overflow-hidden rounded-lg border border-line bg-surface md:grid-cols-12">
              {/* Peer Sidebar */}
              <div className="border-b border-line md:col-span-4 md:border-r md:border-b-0">
                <div className="border-b border-line px-4 py-3">
                  <p className="text-xs font-semibold text-ink">Conversations</p>
                </div>
                <div className="divide-y divide-line">
                  {students
                    .filter(
                      (s) =>
                        connectionByPeer.get(s.id)?.status === 'accepted' ||
                        s.id === activeThreadPeer?.id
                    )
                    .map((s) => {
                      const isSelected = activeThreadPeer?.id === s.id;
                      const threadCount = messages.filter(
                        (m) => m.fromUserId === s.id || m.toUserId === s.id
                      ).length;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => setActivePeerId(s.id)}
                          className={`flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left cursor-pointer transition-colors ${
                            isSelected ? 'bg-forest-soft' : 'hover:bg-paper'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-ink">
                              {s.name}
                            </p>
                            <p className="truncate text-xs text-ink-muted">
                              {s.department}
                            </p>
                          </div>
                          {threadCount > 0 && (
                            <span className="font-mono text-[11px] tabular-nums text-ink-subtle">
                              {threadCount}
                            </span>
                          )}
                        </button>
                      );
                    })}

                  {acceptedConnections.length === 0 && !activeThreadPeer && (
                    <div className="p-5 text-xs leading-relaxed text-ink-muted">
                      Connect with any student from the Directory to start a conversation.
                    </div>
                  )}
                </div>
              </div>

              {/* Active Thread */}
              <div className="flex flex-col md:col-span-8">
                {activeThreadPeer ? (
                  <>
                    <div className="border-b border-line px-5 py-3.5">
                      <p className="text-sm font-semibold text-ink">
                        {activeThreadPeer.name}
                      </p>
                      <p className="text-xs text-ink-muted">
                        {activeThreadPeer.department} · {activeThreadPeer.neighborhood}
                      </p>
                    </div>

                    <div className="flex-1 space-y-3 overflow-y-auto bg-paper/50 p-5">
                      {activeMessages.length === 0 ? (
                        <p className="py-10 text-center text-xs text-ink-muted">
                          No messages yet. Say hello or ask about swapping one of{' '}
                          {activeThreadPeer.name.split(' ')[0]}&apos;s books.
                        </p>
                      ) : (
                        activeMessages.map((msg) => {
                          const mine = msg.fromUserId === currentUser.id;
                          return (
                            <div
                              key={msg.id}
                              className={`flex ${mine ? 'justify-end' : 'justify-start'}`}
                            >
                              <div
                                className={`max-w-[78%] rounded-lg px-4 py-2.5 text-sm ${
                                  mine
                                    ? 'bg-forest text-white'
                                    : 'border border-line bg-surface text-ink'
                                }`}
                              >
                                {msg.bookTitle && (
                                  <p
                                    className={`mb-1 text-[11px] ${
                                      mine ? 'text-white/80' : 'text-ink-subtle'
                                    }`}
                                  >
                                    About: {msg.bookTitle}
                                  </p>
                                )}
                                <p className="leading-relaxed">{msg.body}</p>
                                <p
                                  className={`mt-1 font-mono text-[10px] tabular-nums ${
                                    mine ? 'text-white/75' : 'text-ink-subtle'
                                  }`}
                                >
                                  {formatTimeShort(msg.createdAt)}
                                </p>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>

                    <form
                      onSubmit={handleSend}
                      className="flex items-center gap-2 border-t border-line bg-surface p-3.5"
                    >
                      <input
                        type="text"
                        value={draftMsg}
                        onChange={(e) => setDraftMsg(e.target.value)}
                        placeholder={`Message ${activeThreadPeer.name.split(' ')[0]}…`}
                        aria-label="Write a message"
                        className="h-10 flex-1 rounded-md border border-line bg-paper px-3 text-sm text-ink placeholder:text-ink-subtle focus:border-forest focus:bg-surface"
                      />
                      <button
                        type="submit"
                        disabled={sending || !draftMsg.trim()}
                        className="inline-flex h-10 items-center gap-1.5 rounded-md bg-forest px-4 text-xs font-medium text-white cursor-pointer hover:bg-forest-hover disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
                      >
                        <Send className="h-3.5 w-3.5" aria-hidden="true" />
                        Send
                      </button>
                    </form>
                  </>
                ) : (
                  <div className="flex flex-1 items-center justify-center p-10 text-center text-sm text-ink-muted">
                    Select a student conversation or connect with someone in the Directory.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
