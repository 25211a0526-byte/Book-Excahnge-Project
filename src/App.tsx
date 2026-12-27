import { useEffect, useState } from 'react';
import {
  Book,
  BookApprovalStatus,
  BookCategory,
  BookCondition,
  BootstrapPayload,
  DeliveryMethod,
  DeliveryStage,
  FinePaymentStatus,
  GeoPoint,
  PlatformSettings,
  RequestType,
  StudyStage,
  ViewKey,
} from './types';
import { api, setAuthToken } from './utils/api';
import {
  daysUntil,
  DEFAULT_BORROW_DAYS,
  DEFAULT_FINE_RATE_INR,
} from './utils/storage';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { ExploreView } from './components/ExploreView';
import { StudentsView } from './components/StudentsView';
import { BookDetailModal } from './components/BookDetailModal';
import { PostBookModal } from './components/PostBookModal';
import { AuthModal } from './components/AuthModal';
import { ExchangesView } from './components/ExchangesView';
import { DeliveriesView } from './components/DeliveriesView';
import { MyShelfView } from './components/MyShelfView';
import { CartModal } from './components/CartModal';
import { AdminDashboardView } from './components/AdminDashboardView';

const DEFAULT_SETTINGS: PlatformSettings = {
  collegeName: 'BVRIT Campus Book Exchange',
  allowedEmailDomain: 'bvrit.ac.in',
  enforceEmailDomain: true,
  requireBookApproval: false,
  defaultBorrowDays: DEFAULT_BORROW_DAYS,
  fineRatePerDay: DEFAULT_FINE_RATE_INR,
};

const EMPTY_STATE: BootstrapPayload = {
  user: null,
  hasAdmin: false,
  settings: DEFAULT_SETTINGS,
  categories: [],
  books: [],
  wantedBooks: [],
  students: [],
  requests: [],
  orders: [],
  fines: [],
  notifications: [],
  connections: [],
  messages: [],
};

function stripToken(payload: BootstrapPayload & { token?: string; verificationOtpPreview?: string; createdCount?: number; generatedCount?: number }): BootstrapPayload {
  return {
    user: payload.user,
    hasAdmin: payload.hasAdmin,
    settings: payload.settings ?? DEFAULT_SETTINGS,
    categories: payload.categories ?? [],
    books: payload.books ?? [],
    wantedBooks: payload.wantedBooks ?? [],
    students: payload.students ?? [],
    requests: payload.requests ?? [],
    orders: payload.orders ?? [],
    fines: payload.fines ?? [],
    notifications: payload.notifications ?? [],
    connections: payload.connections ?? [],
    messages: payload.messages ?? [],
    admin: payload.admin,
  };
}

export default function App() {
  const [data, setData] = useState<BootstrapPayload>(EMPTY_STATE);
  const [loading, setLoading] = useState(true);
  const [activeView, setActiveView] = useState<ViewKey>('explore');
  const [selectedBookId, setSelectedBookId] = useState<string | null>(null);
  const [isPostModalOpen, setIsPostModalOpen] = useState(false);
  const [editingBook, setEditingBook] = useState<Book | null>(null);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [highlightedOrderId, setHighlightedOrderId] = useState<string | null>(null);
  const [initialChatPeerId, setInitialChatPeerId] = useState<string | null>(null);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register' | 'verify_otp' | 'setup_admin'>('login');
  const [authModalMessage, setAuthModalMessage] = useState<string | null>(null);
  const [pendingOtpPreview, setPendingOtpPreview] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api
      .bootstrap()
      .then((payload) => {
        if (active) setData(stripToken(payload));
      })
      .catch(() => {
        if (active) setToastMessage('Unable to load catalog right now.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 3600);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const showToast = (msg: string) => setToastMessage(msg);

  const requireAuth = (
    message: string,
    mode: 'login' | 'register' | 'verify_otp' | 'setup_admin' = 'login'
  ) => {
    setAuthModalMessage(message);
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  };

  const navigate = (view: ViewKey) => {
    if (view === 'admin' && data.user?.role !== 'admin') {
      showToast('Administrator access required.');
      return;
    }
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const selectedBook = selectedBookId
    ? data.books.find((b) => b.id === selectedBookId) ?? null
    : null;

  const myAvailableBooks = data.user
    ? data.books.filter(
        (b) => b.ownerId === data.user!.id && b.status === 'available'
      )
    : [];

  const pendingRequestsCount = data.requests.filter(
    (r) => r.status === 'pending' && r.direction === 'incoming'
  ).length;

  const activeDeliveriesCount = data.orders.filter(
    (o) => o.stage !== 'returned' && o.stage !== 'cancelled'
  ).length;

  const pendingConnectionsCount = data.connections.filter(
    (c) => c.status === 'pending' && c.direction === 'incoming'
  ).length;

  const dueSoonOrdersCount = data.orders.filter(
    (o) =>
      o.stage !== 'returned' &&
      o.stage !== 'cancelled' &&
      o.stage !== 'packed' &&
      o.stage !== 'outbound_transit' &&
      daysUntil(o.dueDate) <= 3
  ).length;

  const savedBookIds = data.user?.savedBookIds ?? [];

  const handleOpenPostModal = (bookToEdit: Book | null = null) => {
    if (!data.user) {
      requireAuth('Sign in or create a student account to give a book.');
      return;
    }
    setSelectedBookId(null);
    setEditingBook(bookToEdit);
    setIsPostModalOpen(true);
  };

  const handleLogin = async (payload: { email: string; password: string }) => {
    const result = await api.login(payload);
    setAuthToken(result.token);
    setData(stripToken(result));
    showToast(`Signed in as ${result.user?.name ?? 'user'}`);
    if (result.user?.role === 'admin') {
      navigate('admin');
    }
  };

  const handleRegister = async (payload: {
    name: string;
    rollNumber: string;
    email: string;
    password: string;
    department: string;
    year: string;
    studyStage: StudyStage;
    neighborhood: string;
    city: string;
  }) => {
    const result = await api.register(payload);
    setAuthToken(result.token);
    setData(stripToken(result));
    setPendingOtpPreview(result.verificationOtpPreview ?? null);
    showToast(`Account created — verify your college email OTP`);
    return { verificationOtpPreview: result.verificationOtpPreview };
  };

  const handleSetupAdmin = async (payload: {
    name: string;
    email: string;
    password: string;
  }) => {
    const result = await api.setupAdmin(payload);
    setAuthToken(result.token);
    setData(stripToken(result));
    showToast('Administrator account activated');
    navigate('admin');
  };

  const handleVerifyEmail = async (otp: string) => {
    const updated = await api.verifyEmail(otp);
    setData(stripToken(updated));
    setPendingOtpPreview(null);
    showToast('College email verified!');
  };

  const handleResendOtp = async () => {
    const res = await api.resendVerificationOtp();
    setData(stripToken(res));
    setPendingOtpPreview(res.verificationOtpPreview ?? null);
    showToast('New 6-digit OTP logged in your email preview');
    return { verificationOtpPreview: res.verificationOtpPreview };
  };

  const handleLogout = async () => {
    await api.logout().catch(() => {});
    setAuthToken(null);
    const fresh = await api.bootstrap();
    setData(stripToken(fresh));
    setPendingOtpPreview(null);
    setInitialChatPeerId(null);
    setHighlightedOrderId(null);
    showToast('Signed out');
    navigate('explore');
  };

  const handleSaveBook = async (
    payload: Record<string, unknown>,
    existingId?: string
  ) => {
    const updated = existingId
      ? await api.updateBook(existingId, payload)
      : await api.createBook(payload);
    setData(stripToken(updated));
    setIsPostModalOpen(false);
    setEditingBook(null);
    showToast(
      existingId
        ? 'Book listing updated'
        : data.settings.requireBookApproval && data.user?.role !== 'admin'
        ? 'Book submitted for admin approval'
        : 'Book posted to Explore'
    );
  };

  const handleToggleSaveBook = async (bookId: string) => {
    if (!data.user) {
      requireAuth('Sign in to save books to your reading list.');
      return;
    }
    try {
      const wasSaved = (data.user.savedBookIds ?? []).includes(bookId);
      const updated = await api.toggleSaveBook(bookId);
      setData(stripToken(updated));
      showToast(wasSaved ? 'Removed from Saved Books' : 'Saved to My Shelf');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update bookmark.');
    }
  };

  const handleAddToCart = async (payload: {
    bookId: string;
    mode: 'borrow' | 'exchange' | 'donate';
    offeredBookId?: string;
  }) => {
    const updated = await api.addToCart(payload);
    setData(stripToken(updated));
    showToast('Added to borrowing cart');
  };

  const handleRemoveFromCart = async (itemId: string) => {
    const updated = await api.removeFromCart(itemId);
    setData(stripToken(updated));
    showToast('Removed from cart');
  };

  const handleCheckoutCart = async (payload: {
    deliveryMethod: DeliveryMethod;
    deliveryAddress: string;
    recipientPhone: string;
    preferredWindow: string;
    distanceKm: number;
    note: string;
  }) => {
    const res = await api.checkoutCart(payload);
    setData(stripToken(res));
    showToast(`Order confirmed for ${res.createdCount} book(s)!`);
    navigate('exchanges');
  };

  const handleCreateWanted = async (payload: Record<string, unknown>) => {
    const updated = await api.createWantedBook(payload);
    setData(stripToken(updated));
    showToast('Wanted book request posted');
  };

  const handleDeleteWanted = async (id: string) => {
    try {
      const updated = await api.deleteWantedBook(id);
      setData(stripToken(updated));
      showToast('Wanted request removed');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to remove request.');
    }
  };

  const handleOfferWanted = async (id: string, note: string) => {
    const result = await api.offerWantedBook(id, note);
    setData(stripToken(result));
    if (result.requesterId) {
      setInitialChatPeerId(result.requesterId);
      showToast('Offer sent — opened direct messages');
      navigate('students');
    } else {
      showToast('Offer sent to requester');
    }
  };

  const handleSubmitRequest = async (payload: {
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
  }) => {
    const updated = await api.createRequest({
      bookId: payload.book.id,
      type: payload.type,
      offeredBookId: payload.offeredBookId,
      deliveryMethod: payload.deliveryMethod,
      deliveryAddress: payload.deliveryAddress,
      recipientPhone: payload.recipientPhone,
      preferredWindow: payload.preferredWindow,
      distanceKm: payload.distanceKm,
      dropoffCoords: payload.dropoffCoords,
      note: payload.note,
    });
    setData(stripToken(updated));
    setSelectedBookId(null);
    if (updated.autoOrderId) {
      setHighlightedOrderId(updated.autoOrderId);
      showToast('Delivery scheduled — live location tracking active');
      navigate('deliveries');
    } else {
      showToast(`Request sent for "${payload.book.title}"`);
      navigate('exchanges');
    }
  };

  const handleAcceptRequest = async (requestId: string) => {
    try {
      const updated = await api.respondRequest(requestId, 'accept');
      setData(stripToken(updated));
      setHighlightedOrderId(updated.orderId ?? null);
      showToast('Request accepted — delivery tracking ready');
      navigate('deliveries');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to accept request.');
    }
  };

  const handleDeclineRequest = async (requestId: string) => {
    try {
      const updated = await api.respondRequest(requestId, 'decline');
      setData(stripToken(updated));
      showToast('Request declined');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to decline request.');
    }
  };

  const handleCancelRequest = async (requestId: string) => {
    try {
      const updated = await api.cancelRequest(requestId);
      setData(stripToken(updated));
      showToast('Request cancelled');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to cancel request.');
    }
  };

  const handleAdvanceStage = async (
    orderId: string,
    nextStage: DeliveryStage,
    note: string,
    otp?: string
  ) => {
    try {
      const updated = await api.advanceOrder(orderId, nextStage, note, otp);
      setData(stripToken(updated));
      showToast(
        nextStage === 'delivered'
          ? `Delivered — ${data.settings.defaultBorrowDays}-day return timer started`
          : 'Delivery stage updated'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update delivery.');
    }
  };

  const handleUpdateLocation = async (
    orderId: string,
    payload: { progress?: number; lat?: number; lng?: number; label?: string }
  ) => {
    const updated = await api.updateOrderLocation(orderId, payload);
    setData(stripToken(updated));
    showToast('Live courier location updated');
  };

  const handleScheduleReturn = async (
    orderId: string,
    payload: { returnMethod: DeliveryMethod; returnPickupDate: string; note: string }
  ) => {
    try {
      const updated = await api.scheduleReturn(orderId, payload);
      setData(stripToken(updated));
      showToast('Return pickup scheduled');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to schedule return.');
    }
  };

  const handleVerifyReturn = async (
    orderId: string,
    payload: {
      condition: BookCondition;
      note: string;
      otp?: string;
      rating?: number;
      review?: string;
    }
  ) => {
    const updated = await api.verifyReturn(orderId, payload);
    setData(stripToken(updated));
    showToast('Return verified & reliability score updated');
  };

  const handleExtendDueDate = async (orderId: string) => {
    try {
      const updated = await api.extendOrder(orderId);
      setData(stripToken(updated));
      showToast('Due date extended by 7 days');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to extend due date.');
    }
  };

  const handleMarkFinePaid = async (fineId: string, paymentRef: string) => {
    const updated = await api.markFinePaid(fineId, paymentRef);
    setData(stripToken(updated));
    showToast('Payment reference submitted for admin verification');
  };

  const handleMarkNotificationsRead = async () => {
    const updated = await api.markNotificationsRead();
    setData(stripToken(updated));
  };

  const handleTogglePause = async (bookId: string) => {
    const book = data.books.find((b) => b.id === bookId);
    if (!book) return;
    try {
      const updated = await api.updateBook(bookId, {
        status: book.status === 'paused' ? 'available' : 'paused',
      });
      setData(stripToken(updated));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update status.');
    }
  };

  const handleDeleteBook = async (bookId: string) => {
    try {
      const updated = await api.deleteBook(bookId);
      setData(stripToken(updated));
      showToast('Listing removed');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to remove listing.');
    }
  };

  const handleUpdateProfile = async (payload: {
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
  }) => {
    try {
      const updated = await api.updateProfile(payload);
      setData(stripToken(updated));
      showToast('Profile saved');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save profile.');
    }
  };

  const handleConnect = async (targetUserId: string) => {
    try {
      const updated = await api.requestConnection(targetUserId);
      setData(stripToken(updated));
      showToast('Connection updated');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to connect.');
    }
  };

  const handleRespondConnection = async (
    connectionId: string,
    decision: 'accept' | 'decline'
  ) => {
    try {
      const updated = await api.respondConnection(connectionId, decision);
      setData(stripToken(updated));
      showToast(decision === 'accept' ? 'Connected!' : 'Connection declined');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to respond.');
    }
  };

  const handleSendMessage = async (toUserId: string, body: string) => {
    const updated = await api.sendMessage({ toUserId, body });
    setData(stripToken(updated));
  };

  const handleMessageOwnerFromBook = (ownerId: string) => {
    setSelectedBookId(null);
    if (!data.user) {
      requireAuth('Sign in to connect and message this student.');
      return;
    }
    setInitialChatPeerId(ownerId);
    navigate('students');
  };

  // Admin handlers
  const handleAdminApproveBook = async (
    bookId: string,
    approvalStatus: BookApprovalStatus,
    rejectionReason?: string
  ) => {
    const updated = await api.adminApproveBook(bookId, approvalStatus, rejectionReason);
    setData(stripToken(updated));
  };

  const handleAdminDeleteBook = async (bookId: string) => {
    const updated = await api.adminDeleteBook(bookId);
    setData(stripToken(updated));
  };

  const handleAdminToggleStudentSuspend = async (studentId: string, suspended: boolean) => {
    const updated = await api.adminToggleStudentSuspend(studentId, suspended);
    setData(stripToken(updated));
  };

  const handleAdminCreateCategory = async (payload: {
    name: string;
    group: BookCategory;
    description: string;
  }) => {
    const updated = await api.adminCreateCategory(payload);
    setData(stripToken(updated));
  };

  const handleAdminUpdateCategory = async (
    id: string,
    payload: { name: string; group: BookCategory; description: string }
  ) => {
    const updated = await api.adminUpdateCategory(id, payload);
    setData(stripToken(updated));
  };

  const handleAdminDeleteCategory = async (id: string) => {
    const updated = await api.adminDeleteCategory(id);
    setData(stripToken(updated));
  };

  const handleAdminUpdateOrder = async (
    orderId: string,
    payload: { nextStage?: string; deliveryPartner?: string; note?: string }
  ) => {
    const updated = await api.adminUpdateOrder(orderId, payload);
    setData(stripToken(updated));
  };

  const handleAdminUpdateFineStatus = async (
    fineId: string,
    paymentStatus: FinePaymentStatus
  ) => {
    const updated = await api.adminUpdateFineStatus(fineId, paymentStatus);
    setData(stripToken(updated));
  };

  const handleAdminUpdateSettings = async (payload: Partial<PlatformSettings>) => {
    const updated = await api.adminUpdateSettings(payload);
    setData(stripToken(updated));
  };

  const handleAdminRunReminders = async () => {
    const res = await api.adminRunReminders();
    setData(stripToken(res));
    return res.generatedCount ?? 0;
  };

  return (
    <div className="flex min-h-screen flex-col bg-paper text-ink">
      <Header
        activeView={activeView}
        currentUser={data.user}
        onNavigate={navigate}
        onPrimaryAction={() =>
          data.user ? handleOpenPostModal(null) : requireAuth('Sign in to continue.')
        }
        onOpenCart={() => setIsCartOpen(true)}
        notifications={data.notifications}
        onMarkNotificationsRead={handleMarkNotificationsRead}
        pendingRequestsCount={pendingRequestsCount}
        activeDeliveriesCount={activeDeliveriesCount}
        pendingConnectionsCount={pendingConnectionsCount}
      />

      <main className="flex-1">
        {loading ? (
          <div className="mx-auto max-w-[1200px] px-6 py-24 text-center text-sm text-ink-muted">
            Loading student book catalog…
          </div>
        ) : (
          <>
            {activeView === 'explore' && (
              <ExploreView
                books={data.books}
                categories={data.categories}
                wantedBooks={data.wantedBooks ?? []}
                currentUser={data.user}
                currentUserId={data.user?.id}
                savedBookIds={savedBookIds}
                pendingIncomingRequestsCount={pendingRequestsCount}
                pendingConnectionsCount={pendingConnectionsCount}
                dueSoonOrdersCount={dueSoonOrdersCount}
                onSelectBook={(book) => setSelectedBookId(book.id)}
                onToggleSaveBook={handleToggleSaveBook}
                onPostBook={() => handleOpenPostModal(null)}
                onRequireAuth={() =>
                  requireAuth('Sign in to bookmark or post a wanted book request.')
                }
                onCreateWanted={handleCreateWanted}
                onDeleteWanted={handleDeleteWanted}
                onOfferWanted={handleOfferWanted}
                onGoToStudents={() => navigate('students')}
                onGoToExchanges={() => navigate('exchanges')}
                onGoToDeliveries={() => navigate('deliveries')}
                activeDeliveriesCount={activeDeliveriesCount}
              />
            )}

            {activeView === 'students' && (
              <StudentsView
                currentUser={data.user}
                students={data.students}
                books={data.books}
                connections={data.connections}
                messages={data.messages}
                initialPeerId={initialChatPeerId}
                onRequireAuth={requireAuth}
                onConnect={handleConnect}
                onRespondConnection={handleRespondConnection}
                onSendMessage={handleSendMessage}
                onSelectBook={(book) => setSelectedBookId(book.id)}
              />
            )}

            {activeView === 'exchanges' && (
              <ExchangesView
                currentUser={data.user}
                requests={data.requests}
                books={data.books}
                onRequireAuth={requireAuth}
                onAcceptRequest={handleAcceptRequest}
                onDeclineRequest={handleDeclineRequest}
                onCancelRequest={handleCancelRequest}
                onOpenDeliveries={(orderId) => {
                  setHighlightedOrderId(orderId ?? null);
                  navigate('deliveries');
                }}
                onBrowseBooks={() => navigate('explore')}
              />
            )}

            {activeView === 'deliveries' && (
              <DeliveriesView
                currentUser={data.user}
                orders={data.orders}
                books={data.books}
                fines={data.fines}
                settings={data.settings}
                highlightedOrderId={highlightedOrderId}
                onRequireAuth={requireAuth}
                onAdvanceStage={handleAdvanceStage}
                onUpdateLocation={handleUpdateLocation}
                onScheduleReturn={handleScheduleReturn}
                onVerifyReturn={handleVerifyReturn}
                onExtendDueDate={handleExtendDueDate}
                onMarkFinePaid={handleMarkFinePaid}
                onBrowseBooks={() => navigate('explore')}
              />
            )}

            {activeView === 'shelf' && (
              <MyShelfView
                profile={data.user}
                books={data.books}
                orders={data.orders}
                fines={data.fines}
                onRequireAuth={requireAuth}
                onOpenVerifyEmail={() =>
                  requireAuth('Enter your 6-digit email OTP to verify your college address.', 'verify_otp')
                }
                onOpenAdmin={
                  data.user?.role === 'admin' ? () => navigate('admin') : undefined
                }
                onUpdateProfile={handleUpdateProfile}
                onLogout={handleLogout}
                onPostBook={() => handleOpenPostModal(null)}
                onSelectBook={(book) => setSelectedBookId(book.id)}
                onToggleSaveBook={handleToggleSaveBook}
                onEditBook={(book) => handleOpenPostModal(book)}
                onTogglePause={handleTogglePause}
                onDeleteBook={handleDeleteBook}
              />
            )}

            {activeView === 'admin' && data.user?.role === 'admin' && data.admin && (
              <AdminDashboardView
                admin={data.admin}
                categories={data.categories}
                settings={data.settings}
                onApproveBook={handleAdminApproveBook}
                onDeleteBook={handleAdminDeleteBook}
                onToggleStudentSuspend={handleAdminToggleStudentSuspend}
                onCreateCategory={handleAdminCreateCategory}
                onUpdateCategory={handleAdminUpdateCategory}
                onDeleteCategory={handleAdminDeleteCategory}
                onUpdateOrder={handleAdminUpdateOrder}
                onUpdateFineStatus={handleAdminUpdateFineStatus}
                onUpdateSettings={handleAdminUpdateSettings}
                onRunReminders={handleAdminRunReminders}
              />
            )}
          </>
        )}
      </main>

      <Footer
        onNavigate={navigate}
        onPostBook={() => handleOpenPostModal(null)}
      />

      <BookDetailModal
        book={selectedBook}
        myAvailableBooks={myAvailableBooks}
        profile={data.user}
        settings={data.settings}
        isSaved={selectedBook ? savedBookIds.includes(selectedBook.id) : false}
        onToggleSave={handleToggleSaveBook}
        onAddToCart={handleAddToCart}
        onClose={() => setSelectedBookId(null)}
        onRequireAuth={requireAuth}
        onMessageOwner={handleMessageOwnerFromBook}
        onSubmitRequest={handleSubmitRequest}
        onEditOwnBook={(book) => handleOpenPostModal(book)}
      />

      {data.user && (
        <PostBookModal
          isOpen={isPostModalOpen}
          editingBook={editingBook}
          profile={data.user}
          categories={data.categories}
          defaultBorrowDays={data.settings.defaultBorrowDays}
          requireApproval={data.settings.requireBookApproval && data.user.role !== 'admin'}
          onClose={() => {
            setIsPostModalOpen(false);
            setEditingBook(null);
          }}
          onSaveBook={handleSaveBook}
        />
      )}

      <CartModal
        open={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        currentUser={data.user}
        books={data.books}
        settings={data.settings}
        onRemoveItem={handleRemoveFromCart}
        onCheckout={handleCheckoutCart}
      />

      <AuthModal
        isOpen={authModalOpen}
        initialMode={authModalMode}
        contextMessage={authModalMessage}
        hasAdmin={data.hasAdmin}
        settings={data.settings}
        pendingOtpPreview={pendingOtpPreview}
        onClose={() => {
          setAuthModalOpen(false);
          setAuthModalMessage(null);
        }}
        onLogin={handleLogin}
        onRegister={handleRegister}
        onSetupAdmin={handleSetupAdmin}
        onVerifyEmail={handleVerifyEmail}
        onResendOtp={handleResendOtp}
      />

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-5 bottom-5 z-50 rounded-md border border-line bg-ink px-4 py-2.5 text-xs font-medium text-white shadow-lg"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
