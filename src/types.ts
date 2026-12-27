export type UserRole = 'student' | 'admin';

export type BookCategory = 'academic' | 'non_academic';

export type StudyStage = 'school_16_18' | 'undergrad_19_21' | 'postgrad_22_25';

export type AvailabilityMode = 'exchange' | 'borrow' | 'both' | 'donate';

export type BookCondition =
  | 'New'
  | 'Like New'
  | 'Very Good'
  | 'Good'
  | 'Average'
  | 'Fair'
  | 'Used';

export type BookBinding = 'Hardcover' | 'Paperback' | 'Collector Edition';

export type BookStatus = 'available' | 'reserved' | 'on_loan' | 'paused';

export type BookApprovalStatus = 'pending' | 'approved' | 'rejected';

export type DeliveryMethod = 'courier' | 'locker' | 'pickup';

export type ClothTheme =
  | 'forest'
  | 'slate'
  | 'cobalt'
  | 'plum'
  | 'graphite'
  | 'stone';

export type ViewKey =
  | 'explore'
  | 'students'
  | 'exchanges'
  | 'deliveries'
  | 'shelf'
  | 'admin';

export interface GeoPoint {
  lat: number;
  lng: number;
  label?: string;
}

export interface BookCategoryRecord {
  id: string;
  name: string;
  group: BookCategory;
  description: string;
}

export interface CartItem {
  id: string;
  bookId: string;
  mode: 'borrow' | 'exchange' | 'donate';
  offeredBookId?: string;
  addedAt: string;
}

export interface PlatformSettings {
  collegeName: string;
  allowedEmailDomain: string;
  enforceEmailDomain: boolean;
  requireBookApproval: boolean;
  defaultBorrowDays: number;
  fineRatePerDay: number;
}

export interface StudentProfile {
  id: string;
  name: string;
  role: UserRole;
  rollNumber?: string;
  emailVerified: boolean;
  suspended?: boolean;
  department: string;
  year: string;
  studyStage: StudyStage;
  neighborhood: string;
  city: string;
  bio: string;
  interests: string[];
  coords?: GeoPoint;
  ratingAvg: number;
  ratingCount: number;
  completedReturns: number;
  onTimeReturns: number;
  isCommunityProfile: boolean;
  createdAt: string;
}

export interface UserProfile extends StudentProfile {
  email: string;
  defaultAddress: string;
  phone: string;
  savedBookIds: string[];
  cart: CartItem[];
}

export interface AdminStudentSummary extends StudentProfile {
  email: string;
  uploadedBooksCount: number;
  activeBorrowsCount: number;
  pendingFinesInr: number;
}

export interface Book {
  id: string;
  title: string;
  author: string;
  category: BookCategory;
  studyStage: StudyStage;
  genre: string;
  semester?: string;
  courseCode?: string;
  edition?: string;
  year: number;
  pages: number;
  isbn: string;
  binding: BookBinding;
  condition: BookCondition;
  conditionNotes: string;
  description: string;
  mode: AvailabilityMode;
  status: BookStatus;
  approvalStatus: BookApprovalStatus;
  rejectionReason?: string;
  returnDays: number;
  deliveryMethods: DeliveryMethod[];
  ownerId: string;
  ownerName: string;
  ownerDepartment: string;
  ownerNeighborhood: string;
  ownerRating?: number;
  ownerCompletedReturns?: number;
  pickupCoords?: GeoPoint;
  coverImage?: string;
  clothTheme: ClothTheme;
  postedAt: string;
  timesCirculated: number;
}

export type RequestType = 'exchange' | 'borrow' | 'donate';

export type RequestStatus = 'pending' | 'accepted' | 'declined' | 'cancelled';

export interface ExchangeRequest {
  id: string;
  bookId: string;
  bookTitle: string;
  offeredBookId?: string;
  offeredBookTitle?: string;
  direction: 'incoming' | 'outgoing';
  type: RequestType;
  counterpartyId: string;
  counterpartyName: string;
  counterpartyNeighborhood: string;
  deliveryMethod: DeliveryMethod;
  deliveryAddress: string;
  recipientPhone: string;
  preferredWindow: string;
  distanceKm: number;
  deliveryFeeInr: number;
  returnDays: number;
  note: string;
  status: RequestStatus;
  createdAt: string;
  linkedOrderId?: string;
}

export type DeliveryStage =
  | 'packed'
  | 'outbound_transit'
  | 'delivered'
  | 'return_scheduled'
  | 'return_transit'
  | 'returned'
  | 'cancelled';

export interface DeliveryEvent {
  stage: DeliveryStage;
  label: string;
  timestamp: string;
  note: string;
}

export interface DeliveryOrder {
  id: string;
  trackingCode: string;
  requestId: string;
  bookId: string;
  bookTitle: string;
  bookAuthor: string;
  offeredBookTitle?: string;
  type: RequestType;
  role: 'borrowing' | 'lending' | 'admin';
  lenderName?: string;
  borrowerName?: string;
  counterpartyName: string;
  deliveryMethod: DeliveryMethod;
  deliveryAddress: string;
  recipientPhone: string;
  deliveryPartner?: string;
  distanceKm: number;
  deliveryFeeInr: number;
  pickupCoords: GeoPoint;
  dropoffCoords: GeoPoint;
  courierCoords: GeoPoint;
  routeProgress: number;
  lastLocationUpdate: string;
  handoverOtp: string;
  returnOtp: string;
  handoverVerified?: boolean;
  peerRating?: number;
  peerReview?: string;
  stage: DeliveryStage;
  dispatchDate: string;
  estimatedDelivery: string;
  deliveredDate?: string;
  dueDate: string;
  lateDays: number;
  fineAmountInr: number;
  extensionsUsed: number;
  returnMethod?: DeliveryMethod;
  returnPickupDate?: string;
  returnCondition?: BookCondition;
  returnNotes?: string;
  returnedDate?: string;
  cancelledReason?: string;
  history: DeliveryEvent[];
}

export type FinePaymentStatus = 'pending' | 'marked_paid' | 'verified' | 'waived';

export interface FineRecord {
  id: string;
  orderId: string;
  trackingCode: string;
  bookTitle: string;
  studentId: string;
  studentName: string;
  dueDate: string;
  returnedDate?: string;
  lateDays: number;
  ratePerDay: number;
  amountInr: number;
  paymentStatus: FinePaymentStatus;
  paymentRef?: string;
  createdAt: string;
  verifiedAt?: string;
}

export interface NotificationRecord {
  id: string;
  recipientId: string;
  recipientEmail: string;
  audience: 'student' | 'admin';
  type: string;
  title: string;
  body: string;
  emailSubject: string;
  read: boolean;
  createdAt: string;
}

export interface StudentConnection {
  id: string;
  peerId: string;
  peerName: string;
  peerDepartment: string;
  peerYear: string;
  peerNeighborhood: string;
  direction: 'incoming' | 'outgoing';
  status: 'pending' | 'accepted' | 'declined';
  note: string;
  createdAt: string;
}

export interface DirectMessage {
  id: string;
  fromUserId: string;
  toUserId: string;
  body: string;
  bookId?: string;
  bookTitle?: string;
  createdAt: string;
}

export interface WantedBook {
  id: string;
  title: string;
  author: string;
  category: BookCategory;
  studyStage: StudyStage;
  subject: string;
  semester?: string;
  urgency: 'exam_week' | 'this_month' | 'flexible';
  note: string;
  requesterId: string;
  requesterName: string;
  requesterDepartment: string;
  requesterNeighborhood: string;
  status: 'open' | 'fulfilled';
  createdAt: string;
}

export interface AdminSnapshot {
  students: AdminStudentSummary[];
  allBooks: Book[];
  allOrders: DeliveryOrder[];
  fines: FineRecord[];
  emailLog: NotificationRecord[];
}

export interface BootstrapPayload {
  user: UserProfile | null;
  hasAdmin: boolean;
  settings: PlatformSettings;
  categories: BookCategoryRecord[];
  books: Book[];
  wantedBooks: WantedBook[];
  students: StudentProfile[];
  requests: ExchangeRequest[];
  orders: DeliveryOrder[];
  fines: FineRecord[];
  notifications: NotificationRecord[];
  connections: StudentConnection[];
  messages: DirectMessage[];
  admin?: AdminSnapshot;
}
