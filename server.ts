import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import express, { Request, Response, NextFunction } from 'express';
import { createServer as createViteServer } from 'vite';
import 'dotenv/config';

const OWNER_ADMIN_EMAIL = (process.env.OWNER_ADMIN_EMAIL || '25211a0526@bvrit.ac.in')
  .trim()
  .toLowerCase();

function isOwnerAdmin(
  user: { role?: UserRole; email?: string } | null | undefined
): boolean {
  return (
    !!user &&
    (user.role ?? 'student') === 'admin' &&
    typeof user.email === 'string' &&
    user.email.trim().toLowerCase() === OWNER_ADMIN_EMAIL
  );
}

type UserRole = 'student' | 'admin';
type BookCategory = 'academic' | 'non_academic';
type StudyStage = 'college_17_23';
type AvailabilityMode = 'exchange' | 'borrow' | 'both' | 'donate';
type BookCondition =
  | 'New'
  | 'Like New'
  | 'Very Good'
  | 'Good'
  | 'Average'
  | 'Fair'
  | 'Used';
type BookBinding = 'Hardcover' | 'Paperback' | 'Collector Edition';
type BookStatus = 'available' | 'reserved' | 'on_loan' | 'paused';
type BookApprovalStatus = 'pending' | 'approved' | 'rejected';
type DeliveryMethod = 'courier' | 'locker' | 'pickup';
type ClothTheme = 'forest' | 'slate' | 'cobalt' | 'plum' | 'graphite' | 'stone';
type RequestType = 'exchange' | 'borrow' | 'donate';
type RequestStatus = 'pending' | 'accepted' | 'declined' | 'cancelled';
type FinePaymentStatus = 'pending' | 'marked_paid' | 'verified' | 'waived';
type DeliveryStage =
  | 'packed'
  | 'outbound_transit'
  | 'delivered'
  | 'return_scheduled'
  | 'return_transit'
  | 'returned'
  | 'cancelled';

interface GeoPoint {
  lat: number;
  lng: number;
  label?: string;
}

interface StoredCategory {
  id: string;
  name: string;
  group: BookCategory;
  description: string;
}

interface StoredCartItem {
  id: string;
  bookId: string;
  mode: 'borrow' | 'exchange' | 'donate';
  offeredBookId?: string;
  addedAt: string;
}

interface StoredFine {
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

interface StoredNotification {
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

interface PlatformSettings {
  collegeName: string;
  allowedEmailDomain: string;
  enforceEmailDomain: boolean;
  requireBookApproval: boolean;
  defaultBorrowDays: number;
  fineRatePerDay: number;
}

interface StoredUser {
  id: string;
  name: string;
  email: string;
  role?: UserRole;
  rollNumber?: string;
  emailVerified?: boolean;
  verificationOtp?: string | null;
  suspended?: boolean;
  department: string;
  year: string;
  studyStage?: StudyStage;
  neighborhood: string;
  city: string;
  bio: string;
  interests: string[];
  coords?: GeoPoint;
  ratingSum?: number;
  ratingCount?: number;
  completedReturns?: number;
  onTimeReturns?: number;
  savedBookIds?: string[];
  cart?: StoredCartItem[];
  defaultAddress: string;
  phone: string;
  passwordSalt: string | null;
  passwordHash: string | null;
  createdAt: string;
  isCommunityProfile: boolean;
}

interface StoredBook {
  id: string;
  title: string;
  author: string;
  category: BookCategory;
  studyStage?: StudyStage;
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
  approvalStatus?: BookApprovalStatus;
  rejectionReason?: string;
  returnDays: number;
  deliveryMethods: DeliveryMethod[];
  ownerId: string;
  ownerName: string;
  ownerDepartment: string;
  ownerNeighborhood: string;
  pickupCoords?: GeoPoint;
  coverImage?: string;
  clothTheme: ClothTheme;
  postedAt: string;
  timesCirculated: number;
}

interface StoredRequest {
  id: string;
  bookId: string;
  bookTitle: string;
  offeredBookId?: string;
  offeredBookTitle?: string;
  fromUserId: string;
  fromUserName: string;
  fromNeighborhood: string;
  toUserId: string;
  toUserName: string;
  toNeighborhood: string;
  type: RequestType;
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

interface DeliveryEvent {
  stage: DeliveryStage;
  label: string;
  timestamp: string;
  note: string;
}

interface StoredOrder {
  id: string;
  trackingCode: string;
  requestId: string;
  bookId: string;
  bookTitle: string;
  bookAuthor: string;
  offeredBookId?: string;
  offeredBookTitle?: string;
  type: RequestType;
  lenderId: string;
  lenderName: string;
  borrowerId: string;
  borrowerName: string;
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
  handoverOtp?: string;
  returnOtp?: string;
  handoverVerified?: boolean;
  peerRating?: number;
  peerReview?: string;
  stage: DeliveryStage;
  dispatchDate: string;
  estimatedDelivery: string;
  deliveredDate?: string;
  dueDate: string;
  extensionsUsed: number;
  returnMethod?: DeliveryMethod;
  returnPickupDate?: string;
  returnCondition?: BookCondition;
  returnNotes?: string;
  returnedDate?: string;
  cancelledReason?: string;
  history: DeliveryEvent[];
}

interface StoredConnection {
  id: string;
  fromUserId: string;
  toUserId: string;
  status: 'pending' | 'accepted' | 'declined';
  note: string;
  createdAt: string;
}

interface StoredMessage {
  id: string;
  fromUserId: string;
  toUserId: string;
  body: string;
  bookId?: string;
  bookTitle?: string;
  createdAt: string;
}

interface StoredWantedBook {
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

interface DatabaseSchema {
  users: StoredUser[];
  categories: StoredCategory[];
  books: StoredBook[];
  wantedBooks: StoredWantedBook[];
  requests: StoredRequest[];
  orders: StoredOrder[];
  fines: StoredFine[];
  notifications: StoredNotification[];
  connections: StoredConnection[];
  messages: StoredMessage[];
  settings: PlatformSettings;
}

interface SessionRecord {
  userId: string;
  expiresAt: number;
}

interface AuthedRequest extends Request {
  user?: StoredUser;
  token?: string;
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DATA_FILE = path.join(DATA_DIR, 'folioloop-store.json');
const SESSION_TTL_MS = 1000 * 60 * 60 * 24;

const DEFAULT_SETTINGS: PlatformSettings = {
  collegeName: 'BVRIT Campus Book Exchange',
  allowedEmailDomain: 'bvrit.ac.in',
  enforceEmailDomain: true,
  requireBookApproval: true,
  defaultBorrowDays: 15,
  fineRatePerDay: 10,
};

const DEFAULT_CATEGORIES: StoredCategory[] = [
  { id: 'cat_cs', name: 'Computer Science', group: 'academic', description: 'Algorithms, OS, DBMS, networks, and programming texts.' },
  { id: 'cat_math', name: 'Mathematics', group: 'academic', description: 'Calculus, discrete math, linear algebra, and probability.' },
  { id: 'cat_ece', name: 'Electronics', group: 'academic', description: 'Digital logic, circuits, signals, and embedded systems.' },
  { id: 'cat_mech', name: 'Mechanical Engineering', group: 'academic', description: 'Thermodynamics, fluid mechanics, and CAD references.' },
  { id: 'cat_civil', name: 'Civil Engineering', group: 'academic', description: 'Structures, surveying, concrete, and geotechnical guides.' },
  { id: 'cat_lit', name: 'Novels and Literature', group: 'non_academic', description: 'Fiction, essays, biographies, and leisure reads.' },
  { id: 'cat_comp', name: 'Competitive Examination Books', group: 'academic', description: 'GATE, GRE, CAT, UPSC, and placement prep guides.' },
];

const DELIVERY_STAGE_LABELS: Record<DeliveryStage, string> = {
  packed: 'Approved & packed',
  outbound_transit: 'Out for delivery',
  delivered: 'Delivered',
  return_scheduled: 'Return requested',
  return_transit: 'Return in transit',
  returned: 'Returned & verified',
  cancelled: 'Cancelled',
};

const DELIVERY_METHOD_LABELS: Record<DeliveryMethod, string> = {
  courier: 'Doorstep courier',
  locker: 'Campus book locker',
  pickup: 'Direct handover',
};

const VALID_METHODS: DeliveryMethod[] = ['courier', 'locker', 'pickup'];
const VALID_CONDITIONS: BookCondition[] = [
  'New',
  'Like New',
  'Very Good',
  'Good',
  'Average',
  'Fair',
  'Used',
];
const VALID_BINDINGS: BookBinding[] = ['Hardcover', 'Paperback', 'Collector Edition'];
const VALID_MODES: AvailabilityMode[] = ['exchange', 'borrow', 'both', 'donate'];
const VALID_THEMES: ClothTheme[] = ['forest', 'slate', 'cobalt', 'plum', 'graphite', 'stone'];
const VALID_STAGES: DeliveryStage[] = [
  'packed',
  'outbound_transit',
  'delivered',
  'return_scheduled',
  'return_transit',
  'returned',
  'cancelled',
];

function relativeIso(daysOffset: number): string {
  const d = new Date();
  d.setHours(10, 0, 0, 0);
  d.setDate(d.getDate() + daysOffset);
  return d.toISOString();
}

function createId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

function createTrackingCode(): string {
  return `FL-${1000 + crypto.randomInt(9000)}`;
}

function addDaysIso(baseIso: string, days: number): string {
  const d = new Date(baseIso);
  d.setDate(d.getDate() + days);
  return d.toISOString();
}

function hashPassword(password: string, saltHex: string): string {
  return crypto.scryptSync(password, Buffer.from(saltHex, 'hex'), 64).toString('hex');
}

function verifyPassword(password: string, saltHex: string | null, hashHex: string | null): boolean {
  if (!saltHex || !hashHex) return false;
  try {
    const derived = crypto.scryptSync(password, Buffer.from(saltHex, 'hex'), 64);
    const stored = Buffer.from(hashHex, 'hex');
    if (derived.length !== stored.length) return false;
    return crypto.timingSafeEqual(derived, stored);
  } catch {
    return false;
  }
}

function sanitizeImageUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('/src/assets/images/') && !trimmed.includes('..')) {
    return trimmed;
  }
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) {
    return trimmed.length <= 2_900_000 ? trimmed : undefined;
  }
  return undefined;
}

function strField(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().slice(0, maxLen);
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 160;
}

const DEFAULT_CAMPUS_CENTER: GeoPoint = {
  lat: 17.5449,
  lng: 78.5718,
  label: 'Main Campus Gate',
};

function calcDistanceKm(a: GeoPoint, b: GeoPoint): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.sin(dLng / 2) * Math.sin(dLng / 2) * Math.cos(lat1) * Math.cos(lat2);
  const km = 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  return Math.max(0.5, Math.round(km * 10) / 10);
}

function calcDeliveryFeeInr(_distanceKm: number, _method: DeliveryMethod): number {
  return 0;
}

function lerpCoords(from: GeoPoint, to: GeoPoint, progress: number): GeoPoint {
  const t = Math.min(1, Math.max(0, progress / 100));
  return {
    lat: Number((from.lat + (to.lat - from.lat) * t).toFixed(5)),
    lng: Number((from.lng + (to.lng - from.lng) * t).toFixed(5)),
  };
}

function sanitizeCoords(raw: unknown): GeoPoint | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const lat = Number(obj.lat);
  const lng = Number(obj.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return undefined;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return undefined;
  return {
    lat: Number(lat.toFixed(5)),
    lng: Number(lng.toFixed(5)),
    label: strField(obj.label, 80) || undefined,
  };
}

const VALID_STUDY_STAGES: StudyStage[] = ['college_17_23'];

function inferStudyStage(_user: StoredUser): StudyStage {
  return 'college_17_23';
}

function createOtp(): string {
  return String(crypto.randomInt(1000, 10000));
}

function createEmailOtp(): string {
  return String(crypto.randomInt(100000, 1000000));
}

function calculateLateDays(dueDateIso: string, referenceIso?: string): number {
  const due = new Date(dueDateIso);
  if (Number.isNaN(due.getTime())) return 0;
  const ref = referenceIso ? new Date(referenceIso) : new Date();
  if (Number.isNaN(ref.getTime())) return 0;
  due.setHours(0, 0, 0, 0);
  ref.setHours(0, 0, 0, 0);
  const diffDays = Math.floor((ref.getTime() - due.getTime()) / (1000 * 60 * 60 * 24));
  return Math.max(0, diffDays);
}

function publicUser(user: StoredUser) {
  const ratingCount = user.ratingCount ?? (user.isCommunityProfile ? 6 : 0);
  const ratingSum = user.ratingSum ?? (user.isCommunityProfile ? 29 : 0);
  const ratingAvg =
    ratingCount > 0 ? Math.round((ratingSum / ratingCount) * 10) / 10 : 0;
  return {
    id: user.id,
    name: user.name,
    role: user.role ?? 'student',
    rollNumber: user.rollNumber ?? undefined,
    emailVerified: user.emailVerified ?? true,
    suspended: user.suspended ?? false,
    department: user.department,
    year: user.year,
    studyStage: inferStudyStage(user),
    neighborhood: user.neighborhood,
    city: user.city,
    bio: user.bio,
    interests: user.interests,
    coords: user.coords,
    ratingAvg,
    ratingCount,
    completedReturns: user.completedReturns ?? (user.isCommunityProfile ? 6 : 0),
    onTimeReturns: user.onTimeReturns ?? (user.isCommunityProfile ? 6 : 0),
    isCommunityProfile: user.isCommunityProfile,
    createdAt: user.createdAt,
  };
}

function selfUser(user: StoredUser) {
  return {
    ...publicUser(user),
    email: user.email,
    defaultAddress: user.defaultAddress,
    phone: user.phone,
    savedBookIds: Array.isArray(user.savedBookIds) ? user.savedBookIds : [],
    cart: Array.isArray(user.cart) ? user.cart : [],
  };
}

function createInitialDb(): DatabaseSchema {
  const users: StoredUser[] = [
    {
      id: 'stu_hannah',
      name: 'Hannah Brooks',
      email: 'hannah.brooks@campus.example',
      department: 'Computer Science',
      year: 'Year 3 · Sem 5',
      neighborhood: 'North Campus Dorms',
      city: 'Hyderabad',
      bio: 'Swapping systems textbooks and literary fiction between midterms.',
      interests: ['Algorithms', 'Operating Systems', 'Literary Fiction'],
      coords: { lat: 17.5521, lng: 78.5794, label: 'North Campus Dorms' },
      defaultAddress: 'North Hall, Room 214',
      phone: '(503) 555-0148',
      passwordSalt: null,
      passwordHash: null,
      createdAt: relativeIso(-60),
      isCommunityProfile: true,
    },
    {
      id: 'stu_tomas',
      name: 'Tomas Lind',
      email: 'tomas.lind@campus.example',
      department: 'Architecture & Design',
      year: 'Year 3 · Sem 6',
      neighborhood: 'Studio Commons',
      city: 'Hyderabad',
      bio: 'Collecting drafting monographs, urbanism essays, and design theory readers.',
      interests: ['Architecture', 'Typography', 'Urban History'],
      coords: { lat: 17.4947, lng: 78.3996, label: 'Studio Commons' },
      defaultAddress: 'Studio Commons, Unit 12',
      phone: '(503) 555-0163',
      passwordSalt: null,
      passwordHash: null,
      createdAt: relativeIso(-52),
      isCommunityProfile: true,
    },
    {
      id: 'stu_priya',
      name: 'Priya Menon',
      email: 'priya.menon@campus.example',
      department: 'Mathematics & Data',
      year: 'Year 2 · Sem 4',
      neighborhood: 'Oakridge Apartments',
      city: 'Hyderabad',
      bio: 'Happy to lend calculus workbooks, probability notes, and nature writing.',
      interests: ['Linear Algebra', 'Competitive Exams', 'Science & Nature'],
      coords: { lat: 17.5169, lng: 78.4782, label: 'Oakridge Apartments' },
      defaultAddress: 'Oakridge Apt 4C',
      phone: '(503) 555-0181',
      passwordSalt: null,
      passwordHash: null,
      createdAt: relativeIso(-48),
      isCommunityProfile: true,
    },
    {
      id: 'stu_daniel',
      name: 'Daniel Park',
      email: 'daniel.park@campus.example',
      department: 'Mechanical Engineering',
      year: 'Year 4 · Sem 7',
      neighborhood: 'Secunderabad Station Road',
      city: 'Hyderabad',
      bio: 'Passing down exam prep guides and engineering classics before graduation.',
      interests: ['Thermodynamics', 'Exam Prep', 'History'],
      coords: { lat: 17.4399, lng: 78.4983, label: 'Station Locker #4' },
      defaultAddress: 'Station Library Locker #4',
      phone: '(503) 555-0155',
      passwordSalt: null,
      passwordHash: null,
      createdAt: relativeIso(-40),
      isCommunityProfile: true,
    },
    {
      id: 'stu_sonia',
      name: 'Sonia Alvarez',
      email: 'sonia.alvarez@campus.example',
      department: 'Economics & Literature',
      year: 'Year 2 · Sem 3',
      neighborhood: 'Kondapur',
      city: 'Hyderabad',
      bio: 'Always looking for annotated poetry, memoir, and microeconomics editions.',
      interests: ['Microeconomics', 'Essays & Memoir', 'Poetry'],
      coords: { lat: 17.4622, lng: 78.3568, label: 'Kondapur Hub' },
      defaultAddress: 'Kondapur Terrace 8A',
      phone: '(503) 555-0129',
      passwordSalt: null,
      passwordHash: null,
      createdAt: relativeIso(-35),
      isCommunityProfile: true,
    },
  ];

  const books: StoredBook[] = [
    {
      id: 'book_1',
      title: 'Data Structures & Algorithm Design',
      author: 'Mark Allen Weiss',
      category: 'academic',
      genre: 'Computer Science',
      semester: 'Sem 3',
      courseCode: 'CS-204',
      edition: '4th Edition',
      year: 2022,
      pages: 640,
      isbn: '978-0-133-00462-5',
      binding: 'Paperback',
      condition: 'Very Good',
      conditionNotes: 'Clean code listings, light pencil bookmarks in tree chapter.',
      description:
        'Core undergraduate textbook covering stacks, trees, heaps, graph traversal, and dynamic programming with worked exercises.',
      mode: 'both',
      status: 'available',
      returnDays: 30,
      deliveryMethods: ['courier', 'locker', 'pickup'],
      ownerId: 'stu_hannah',
      ownerName: 'Hannah Brooks',
      ownerDepartment: 'Computer Science',
      ownerNeighborhood: 'North Campus Dorms',
      clothTheme: 'cobalt',
      postedAt: relativeIso(-2),
      timesCirculated: 5,
    },
    {
      id: 'book_2',
      title: 'The Salt Cedar Garden',
      author: 'Nora Halvorsen',
      category: 'non_academic',
      genre: 'Literary Fiction',
      year: 2023,
      pages: 342,
      isbn: '978-0-316-48219-4',
      binding: 'Hardcover',
      condition: 'Like New',
      conditionNotes: 'Clean dust jacket, no marginalia, tight sewn binding.',
      description:
        'A quiet coastal novel following two sisters restoring a wind-scoured botanical house across four changing winters. Ideal for semester breaks.',
      mode: 'both',
      status: 'available',
      returnDays: 21,
      deliveryMethods: ['courier', 'locker', 'pickup'],
      ownerId: 'stu_hannah',
      ownerName: 'Hannah Brooks',
      ownerDepartment: 'Computer Science',
      ownerNeighborhood: 'North Campus Dorms',
      coverImage: '/src/assets/images/cover_literary_fiction_1798353277440.jpg',
      clothTheme: 'forest',
      postedAt: relativeIso(-3),
      timesCirculated: 4,
    },
    {
      id: 'book_3',
      title: 'Calculus: Early Transcendentals',
      author: 'James Stewart',
      category: 'academic',
      genre: 'Mathematics',
      semester: 'Sem 1–2',
      courseCode: 'MATH-101',
      edition: '8th Edition',
      year: 2021,
      pages: 1120,
      isbn: '978-1-285-74155-0',
      binding: 'Hardcover',
      condition: 'Good',
      conditionNotes: 'Minor wear on spine edge; problem sets unmarked.',
      description:
        'Complete reference covering limits, derivatives, multivariable calculus, vector fields, and differential equations.',
      mode: 'borrow',
      status: 'available',
      returnDays: 30,
      deliveryMethods: ['locker', 'pickup', 'courier'],
      ownerId: 'stu_priya',
      ownerName: 'Priya Menon',
      ownerDepartment: 'Mathematics & Data',
      ownerNeighborhood: 'Oakridge Apartments',
      clothTheme: 'slate',
      postedAt: relativeIso(-4),
      timesCirculated: 8,
    },
    {
      id: 'book_4',
      title: 'Rooms of Light and Concrete',
      author: 'David Okafor',
      category: 'academic',
      genre: 'Architecture & Design',
      semester: 'Year 3',
      courseCode: 'ARCH-310',
      edition: 'Studio Edition',
      year: 2022,
      pages: 268,
      isbn: '978-1-838-66012-7',
      binding: 'Collector Edition',
      condition: 'Very Good',
      conditionNotes: 'Minor soft edge at lower spine; crisp photographic plates.',
      description:
        'Measured floor plans and daylighting case studies of twenty public libraries and reading rooms across Europe and Japan.',
      mode: 'borrow',
      status: 'available',
      returnDays: 21,
      deliveryMethods: ['courier', 'locker'],
      ownerId: 'stu_tomas',
      ownerName: 'Tomas Lind',
      ownerDepartment: 'Architecture & Design',
      ownerNeighborhood: 'Studio Commons',
      coverImage: '/src/assets/images/cover_design_monograph_1798353277754.jpg',
      clothTheme: 'graphite',
      postedAt: relativeIso(-5),
      timesCirculated: 6,
    },
    {
      id: 'book_5',
      title: 'Field Notes on Quiet Forests',
      author: 'Rachel Takahashi',
      category: 'non_academic',
      genre: 'Science & Nature',
      year: 2024,
      pages: 310,
      isbn: '978-0-593-22401-8',
      binding: 'Hardcover',
      condition: 'Like New',
      conditionNotes: 'Read once in a smoke-free apartment; ribbon bookmark intact.',
      description:
        'Twelve seasonal walks tracing old-growth canopy ecology, moss resilience, and soundscapes across the Pacific Northwest.',
      mode: 'both',
      status: 'available',
      returnDays: 21,
      deliveryMethods: ['courier', 'locker', 'pickup'],
      ownerId: 'stu_priya',
      ownerName: 'Priya Menon',
      ownerDepartment: 'Mathematics & Data',
      ownerNeighborhood: 'Oakridge Apartments',
      coverImage: '/src/assets/images/cover_science_nature_1798353278431.jpg',
      clothTheme: 'slate',
      postedAt: relativeIso(-6),
      timesCirculated: 3,
    },
    {
      id: 'book_6',
      title: 'Engineering Thermodynamics Workbook',
      author: 'Yunus Cengel',
      category: 'academic',
      genre: 'Engineering',
      semester: 'Sem 4',
      courseCode: 'ME-212',
      edition: '9th Edition',
      year: 2020,
      pages: 810,
      isbn: '978-1-259-82267-4',
      binding: 'Paperback',
      condition: 'Good',
      conditionNotes: 'Includes steam table foldout sheet; neat highlighter in Ch. 4.',
      description:
        'Practical worked examples covering energy conversion, entropy, Rankine cycles, and heat transfer fundamentals.',
      mode: 'exchange',
      status: 'available',
      returnDays: 30,
      deliveryMethods: ['locker', 'pickup'],
      ownerId: 'stu_daniel',
      ownerName: 'Daniel Park',
      ownerDepartment: 'Mechanical Engineering',
      ownerNeighborhood: 'Irvington',
      clothTheme: 'graphite',
      postedAt: relativeIso(-7),
      timesCirculated: 6,
    },
    {
      id: 'book_7',
      title: 'Letters from a Small Kitchen',
      author: 'Claire Beaulieu',
      category: 'non_academic',
      genre: 'Essays & Memoir',
      year: 2021,
      pages: 224,
      isbn: '978-1-982-14502-3',
      binding: 'Hardcover',
      condition: 'Very Good',
      conditionNotes: 'Exposed stitched spine intact; pages bright and unmarked.',
      description:
        'Reflective essays on seasonal cooking, borrowed recipes, and small neighborhood rituals through long winters.',
      mode: 'exchange',
      status: 'available',
      returnDays: 14,
      deliveryMethods: ['courier', 'pickup'],
      ownerId: 'stu_tomas',
      ownerName: 'Tomas Lind',
      ownerDepartment: 'Architecture & Design',
      ownerNeighborhood: 'Studio Commons',
      coverImage: '/src/assets/images/cover_essay_memoir_1798353277576.jpg',
      clothTheme: 'stone',
      postedAt: relativeIso(-8),
      timesCirculated: 5,
    },
    {
      id: 'book_8',
      title: 'Principles of Microeconomics',
      author: 'N. Gregory Mankiw',
      category: 'academic',
      genre: 'Economics & Business',
      semester: 'Sem 2',
      courseCode: 'ECON-105',
      edition: '8th Edition',
      year: 2021,
      pages: 528,
      isbn: '978-1-305-97149-3',
      binding: 'Paperback',
      condition: 'Like New',
      conditionNotes: 'Crisp cover, zero pen marks, study cards still sealed.',
      description:
        'Clear introduction to supply and demand, elasticity, market structures, welfare economics, and public policy.',
      mode: 'both',
      status: 'available',
      returnDays: 21,
      deliveryMethods: ['courier', 'locker', 'pickup'],
      ownerId: 'stu_sonia',
      ownerName: 'Sonia Alvarez',
      ownerDepartment: 'Economics & Literature',
      ownerNeighborhood: 'Sellwood',
      clothTheme: 'forest',
      postedAt: relativeIso(-9),
      timesCirculated: 4,
    },
    {
      id: 'book_9',
      title: 'Merchants of the Inland Sea',
      author: 'Farid Al-Mansoor',
      category: 'non_academic',
      genre: 'World History',
      year: 2020,
      pages: 486,
      isbn: '978-0-691-19044-1',
      binding: 'Hardcover',
      condition: 'Good',
      conditionNotes: 'Light corner rubbing on linen board; clean interior maps.',
      description:
        'A sweeping history of maritime trade networks, mapmakers, and bookbinders linking port cities around the Mediterranean.',
      mode: 'borrow',
      status: 'available',
      returnDays: 21,
      deliveryMethods: ['courier', 'locker'],
      ownerId: 'stu_daniel',
      ownerName: 'Daniel Park',
      ownerDepartment: 'Mechanical Engineering',
      ownerNeighborhood: 'Irvington',
      coverImage: '/src/assets/images/cover_world_history_1798353275961.jpg',
      clothTheme: 'plum',
      postedAt: relativeIso(-10),
      timesCirculated: 7,
    },
    {
      id: 'book_10',
      title: 'Quantitative Aptitude & Exam Practice',
      author: 'R. S. Aggarwal',
      category: 'academic',
      genre: 'Exam Prep',
      semester: 'Competitive Prep',
      edition: 'Revised 2024',
      year: 2024,
      pages: 740,
      isbn: '978-9-352-53402-9',
      binding: 'Paperback',
      condition: 'Very Good',
      conditionNotes: 'All mock test answer sheets blank; minor shelf crease.',
      description:
        'Timed practice sets for campus placement tests, graduate entrance exams, logical reasoning, and quantitative drills.',
      mode: 'both',
      status: 'available',
      returnDays: 14,
      deliveryMethods: ['courier', 'locker', 'pickup'],
      ownerId: 'stu_daniel',
      ownerName: 'Daniel Park',
      ownerDepartment: 'Mechanical Engineering',
      ownerNeighborhood: 'Irvington',
      clothTheme: 'plum',
      postedAt: relativeIso(-11),
      timesCirculated: 9,
    },
    {
      id: 'book_11',
      title: 'A Geometry of Everyday Things',
      author: 'Kenji Watanabe',
      category: 'non_academic',
      genre: 'Self-Development',
      year: 2022,
      pages: 294,
      isbn: '978-0-143-13518-2',
      binding: 'Paperback',
      condition: 'Very Good',
      conditionNotes: 'Faint pencil note inside front flyleaf; spotless chapters.',
      description:
        'Explores proportion, typography, and tactile material choices in ceramic bowls, pocket notebooks, folding chairs, and signage.',
      mode: 'exchange',
      status: 'available',
      returnDays: 21,
      deliveryMethods: ['locker', 'pickup'],
      ownerId: 'stu_sonia',
      ownerName: 'Sonia Alvarez',
      ownerDepartment: 'Economics & Literature',
      ownerNeighborhood: 'Sellwood',
      clothTheme: 'cobalt',
      postedAt: relativeIso(-12),
      timesCirculated: 3,
    },
    {
      id: 'book_12',
      title: 'Winter Notebooks',
      author: 'Amara Osei',
      category: 'non_academic',
      genre: 'Poetry',
      year: 2024,
      pages: 148,
      isbn: '978-1-555-97882-9',
      binding: 'Paperback',
      condition: 'Like New',
      conditionNotes: 'Uncurled edges, matte cotton stock cover.',
      description:
        'Short lyric poems attentive to dusk light, transit platforms, family letters, and ordinary kindness.',
      mode: 'both',
      status: 'available',
      returnDays: 14,
      deliveryMethods: ['courier', 'locker', 'pickup'],
      ownerId: 'stu_sonia',
      ownerName: 'Sonia Alvarez',
      ownerDepartment: 'Economics & Literature',
      ownerNeighborhood: 'Sellwood',
      clothTheme: 'stone',
      postedAt: relativeIso(-13),
      timesCirculated: 1,
    },
  ];

  const wantedBooks: StoredWantedBook[] = [
    {
      id: 'want_1',
      title: 'Engineering Physics Reference',
      author: 'S.L. Kakani',
      category: 'academic',
      studyStage: 'college_17_23',
      subject: 'Mathematics',
      semester: 'Year 1 · Sem 1–2',
      urgency: 'exam_week',
      note: 'Need for mid-semester revision next week—happy to return cleanly after exams.',
      requesterId: 'stu_priya',
      requesterName: 'Priya Menon',
      requesterDepartment: 'Mathematics & Data',
      requesterNeighborhood: 'Oakridge Apartments',
      status: 'open',
      createdAt: relativeIso(-1),
    },
    {
      id: 'want_2',
      title: 'Discrete Mathematics and Its Applications',
      author: 'Kenneth H. Rosen',
      category: 'academic',
      studyStage: 'college_17_23',
      subject: 'Computer Science',
      semester: 'Year 2 · Sem 3',
      urgency: 'this_month',
      note: 'Prefer 7th or 8th edition. Can pick up at Central Library Gate or coordinate campus handover.',
      requesterId: 'stu_hannah',
      requesterName: 'Hannah Brooks',
      requesterDepartment: 'Computer Science',
      requesterNeighborhood: 'North Campus Dorms',
      status: 'open',
      createdAt: relativeIso(-2),
    },
    {
      id: 'want_3',
      title: 'Atomic Habits',
      author: 'James Clear',
      category: 'non_academic',
      studyStage: 'college_17_23',
      subject: 'Self-Development',
      urgency: 'flexible',
      note: 'Can swap with Quantitative Aptitude or return within 2 weeks.',
      requesterId: 'stu_daniel',
      requesterName: 'Daniel Park',
      requesterDepartment: 'Mechanical Engineering',
      requesterNeighborhood: 'Secunderabad Station Road',
      status: 'open',
      createdAt: relativeIso(-3),
    },
  ];

  return {
    users,
    categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
    books: books.map((b) => ({ ...b, approvalStatus: 'approved' as BookApprovalStatus })),
    wantedBooks,
    requests: [],
    orders: [],
    fines: [],
    notifications: [],
    connections: [],
    messages: [],
    settings: { ...DEFAULT_SETTINGS },
  };
}

function loadDb(): DatabaseSchema {
  try {
    if (!fs.existsSync(DATA_FILE)) {
      const fresh = createInitialDb();
      saveDb(fresh);
      return fresh;
    }
    const raw = fs.readFileSync(DATA_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
    if (
      !Array.isArray(parsed.users) ||
      !Array.isArray(parsed.books) ||
      !Array.isArray(parsed.requests) ||
      !Array.isArray(parsed.orders) ||
      !Array.isArray(parsed.connections) ||
      !Array.isArray(parsed.messages)
    ) {
      const fresh = createInitialDb();
      saveDb(fresh);
      return fresh;
    }
    // Backward-compatible hydration for older local store files
    if (!Array.isArray(parsed.wantedBooks) || parsed.wantedBooks.length === 0) {
      parsed.wantedBooks = createInitialDb().wantedBooks;
    }
    if (!Array.isArray(parsed.categories) || parsed.categories.length === 0) {
      parsed.categories = DEFAULT_CATEGORIES.map((c) => ({ ...c }));
    } else {
      parsed.categories = parsed.categories.filter(
        (c) => c.id !== 'cat_other' && c.name !== 'Other Academic Books'
      );
    }
    if (!Array.isArray(parsed.fines)) parsed.fines = [];
    if (!Array.isArray(parsed.notifications)) parsed.notifications = [];
    parsed.settings = {
      ...DEFAULT_SETTINGS,
      ...(parsed.settings ?? {}),
      enforceEmailDomain: true,
      requireBookApproval: true,
    };
    parsed.books = parsed.books.map((b) => ({
      ...b,
      studyStage: 'college_17_23',
      approvalStatus: b.approvalStatus ?? 'approved',
    }));
    parsed.wantedBooks = (parsed.wantedBooks ?? []).map((w) => ({
      ...w,
      studyStage: 'college_17_23',
    }));
    parsed.requests = parsed.requests.map((r) => ({
      ...r,
      deliveryFeeInr: 0,
    }));
    parsed.orders = parsed.orders.map((o) => ({
      ...o,
      deliveryFeeInr: 0,
    }));
    parsed.users = parsed.users.map((u) => ({
      ...u,
      role:
        u.role === 'admin' && u.email.trim().toLowerCase() === OWNER_ADMIN_EMAIL
          ? 'admin'
          : 'student',
      studyStage: 'college_17_23',
      emailVerified: true,
      suspended: u.suspended ?? false,
      cart: Array.isArray(u.cart) ? u.cart : [],
    }));
    return parsed as DatabaseSchema;
  } catch {
    const fresh = createInitialDb();
    saveDb(fresh);
    return fresh;
  }
}

function saveDb(db: DatabaseSchema): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tempFile = `${DATA_FILE}.tmp`;
  fs.writeFileSync(tempFile, JSON.stringify(db, null, 2), 'utf-8');
  fs.renameSync(tempFile, DATA_FILE);
}

function resetOwnerPassword(newPassword: string): boolean {
  const admin = db.users.find(
    (u) => u.email.trim().toLowerCase() === OWNER_ADMIN_EMAIL
  );

  if (!admin) return false;

  const salt = crypto.randomBytes(16).toString('hex');

  admin.passwordSalt = salt;
  admin.passwordHash = hashPassword(newPassword, salt);

  saveDb(db);
  return true;
}

const db = loadDb();
if (process.env.ADMIN_RESET_PASSWORD) {
  resetOwnerPassword(process.env.ADMIN_RESET_PASSWORD);
}
const sessions = new Map<string, SessionRecord>();

function createSession(userId: string): string {
  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, { userId, expiresAt: Date.now() + SESSION_TTL_MS });
  return token;
}

function extractToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token || null;
}

function resolveUser(req: Request): { user: StoredUser; token: string } | null {
  const token = extractToken(req);
  if (!token) return null;
  const session = sessions.get(token);
  if (!session) return null;
  if (Date.now() > session.expiresAt) {
    sessions.delete(token);
    return null;
  }
  const user = db.users.find((u) => u.id === session.userId);
  if (!user) return null;
  return { user, token };
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const resolved = resolveUser(req);
  if (!resolved) {
    res.status(401).json({ error: 'Please sign in to continue.' });
    return;
  }
  if (resolved.user.suspended) {
    res.status(403).json({ error: 'Your account is suspended. Contact the college administrator.' });
    return;
  }
  req.user = resolved.user;
  req.token = resolved.token;
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  requireAuth(req, res, () => {
    if (!isOwnerAdmin(req.user)) {
      res.status(403).json({
        error: 'Admin access is restricted to the authorized platform owner.',
      });
      return;
    }
    next();
  });
}

function pushNotification(params: {
  recipientId: string;
  recipientEmail: string;
  audience: 'student' | 'admin';
  type: string;
  title: string;
  body: string;
  emailSubject: string;
}) {
  db.notifications.unshift({
    id: createId('ntf'),
    recipientId: params.recipientId,
    recipientEmail: params.recipientEmail,
    audience: params.audience,
    type: params.type,
    title: params.title,
    body: params.body,
    emailSubject: params.emailSubject,
    read: false,
    createdAt: new Date().toISOString(),
  });
  if (db.notifications.length > 250) {
    db.notifications = db.notifications.slice(0, 250);
  }
}

function notifyAdmins(type: string, title: string, body: string, emailSubject: string) {
  const admins = db.users.filter((u) => isOwnerAdmin(u));
  if (admins.length === 0) {
    pushNotification({
      recipientId: 'admin_queue',
      recipientEmail: `admin@${db.settings.allowedEmailDomain}`,
      audience: 'admin',
      type,
      title,
      body,
      emailSubject,
    });
    return;
  }
  for (const admin of admins) {
    pushNotification({
      recipientId: admin.id,
      recipientEmail: admin.email,
      audience: 'admin',
      type,
      title,
      body,
      emailSubject,
    });
  }
}

function inferBookStage(_book: StoredBook): StudyStage {
  return 'college_17_23';
}

function serializeOrder(o: StoredOrder, role: 'borrowing' | 'lending' | 'admin') {
  const isActiveLateCheck =
    o.stage === 'delivered' ||
    o.stage === 'return_scheduled' ||
    o.stage === 'return_transit';
  const lateDays =
    o.stage === 'returned'
      ? calculateLateDays(o.dueDate, o.returnedDate)
      : isActiveLateCheck
      ? calculateLateDays(o.dueDate)
      : 0;
  const fineAmountInr = lateDays * (db.settings.fineRatePerDay ?? 10);
  return {
    id: o.id,
    trackingCode: o.trackingCode,
    requestId: o.requestId,
    bookId: o.bookId,
    bookTitle: o.bookTitle,
    bookAuthor: o.bookAuthor,
    offeredBookTitle: o.offeredBookTitle,
    type: o.type,
    role,
    lenderName: o.lenderName,
    borrowerName: o.borrowerName,
    counterpartyName: role === 'lending' ? o.borrowerName : o.lenderName,
    deliveryMethod: o.deliveryMethod,
    deliveryAddress: o.deliveryAddress,
    recipientPhone: o.recipientPhone,
    deliveryPartner: o.deliveryPartner,
    distanceKm: o.distanceKm ?? 4.2,
    deliveryFeeInr: 0,
    pickupCoords: o.pickupCoords ?? DEFAULT_CAMPUS_CENTER,
    dropoffCoords: o.dropoffCoords ?? DEFAULT_CAMPUS_CENTER,
    courierCoords: o.courierCoords ?? o.pickupCoords ?? DEFAULT_CAMPUS_CENTER,
    routeProgress: o.routeProgress ?? 0,
    lastLocationUpdate: o.lastLocationUpdate ?? o.dispatchDate,
    handoverOtp: role === 'lending' ? '' : (o.handoverOtp ?? ''),
    returnOtp: role === 'lending' ? '' : (o.returnOtp ?? ''),
    handoverVerified: o.handoverVerified ?? false,
    peerRating: o.peerRating,
    peerReview: o.peerReview,
    stage: o.stage,
    dispatchDate: o.dispatchDate,
    estimatedDelivery: o.estimatedDelivery,
    deliveredDate: o.deliveredDate,
    dueDate: o.dueDate,
    lateDays,
    fineAmountInr,
    extensionsUsed: o.extensionsUsed,
    returnMethod: o.returnMethod,
    returnPickupDate: o.returnPickupDate,
    returnCondition: o.returnCondition,
    returnNotes: o.returnNotes,
    returnedDate: o.returnedDate,
    cancelledReason: o.cancelledReason,
    history: o.history,
  };
}

function runReminderAndFineScan(): number {
  let generated = 0;
  const fineRate = db.settings.fineRatePerDay ?? 10;

  for (const order of db.orders) {
    if (
      order.stage !== 'delivered' &&
      order.stage !== 'return_scheduled' &&
      order.stage !== 'return_transit'
    ) {
      continue;
    }
    const borrower = db.users.find((u) => u.id === order.borrowerId);
    if (!borrower) continue;

    const due = new Date(order.dueDate);
    due.setHours(0, 0, 0, 0);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const diffDays = Math.round((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

    if (diffDays === 3) {
      const exists = db.notifications.some(
        (n) => n.recipientId === borrower.id && n.type === `reminder_3d_${order.id}`
      );
      if (!exists) {
        pushNotification({
          recipientId: borrower.id,
          recipientEmail: borrower.email,
          audience: 'student',
          type: `reminder_3d_${order.id}`,
          title: `Return reminder: ${order.bookTitle}`,
          body: `Your ${db.settings.defaultBorrowDays || 15}-day borrowing window ends in 3 days (${order.trackingCode}). Schedule a free return${fineRate > 0 ? ` to avoid ₹${fineRate}/day late fine` : ''}.`,
          emailSubject: `[${db.settings.collegeName}] Return due in 3 days — ${order.bookTitle}`,
        });
        generated += 1;
      }
    } else if (diffDays === 1) {
      const exists = db.notifications.some(
        (n) => n.recipientId === borrower.id && n.type === `reminder_1d_${order.id}`
      );
      if (!exists) {
        pushNotification({
          recipientId: borrower.id,
          recipientEmail: borrower.email,
          audience: 'student',
          type: `reminder_1d_${order.id}`,
          title: `Urgent return reminder: ${order.bookTitle}`,
          body: `Due tomorrow! Please submit a return request for ${order.trackingCode}. Late fine is ₹${fineRate}/day.`,
          emailSubject: `[${db.settings.collegeName}] Urgent: Return due tomorrow — ${order.bookTitle}`,
        });
        generated += 1;
      }
    } else if (diffDays < 0) {
      const lateDays = Math.abs(diffDays);
      const amountInr = lateDays * fineRate;
      if (fineRate <= 0) {
        continue;
      }
      let fine = db.fines.find((f) => f.orderId === order.id);
      if (!fine) {
        fine = {
          id: createId('fine'),
          orderId: order.id,
          trackingCode: order.trackingCode,
          bookTitle: order.bookTitle,
          studentId: borrower.id,
          studentName: borrower.name,
          dueDate: order.dueDate,
          lateDays,
          ratePerDay: fineRate,
          amountInr,
          paymentStatus: 'pending',
          createdAt: new Date().toISOString(),
        };
        db.fines.unshift(fine);
        pushNotification({
          recipientId: borrower.id,
          recipientEmail: borrower.email,
          audience: 'student',
          type: `overdue_${order.id}`,
          title: `Overdue fine generated: ₹${amountInr}`,
          body: `${order.bookTitle} is ${lateDays} day(s) overdue. Current late fine is ₹${amountInr} (₹${fineRate}/day).`,
          emailSubject: `[${db.settings.collegeName}] Overdue alert & ₹${amountInr} fine — ${order.bookTitle}`,
        });
        notifyAdmins(
          `admin_overdue_${order.id}`,
          `Overdue book: ${order.bookTitle}`,
          `${borrower.name} is ${lateDays} day(s) overdue on ${order.trackingCode} (₹${amountInr}).`,
          `[Admin Alert] Overdue book ${order.trackingCode}`
        );
        generated += 1;
      } else if (fine.paymentStatus === 'pending') {
        fine.lateDays = lateDays;
        fine.amountInr = amountInr;
      }
    }
  }
  return generated;
}

function buildUserScopedPayload(user: StoredUser | null) {
  const hasAdmin = db.users.some((u) => isOwnerAdmin(u));
  const mapBook = (b: StoredBook) => {
    const owner = db.users.find((u) => u.id === b.ownerId);
    const ownerPub = owner ? publicUser(owner) : null;
    return {
      ...b,
      approvalStatus: b.approvalStatus ?? 'approved',
      studyStage: inferBookStage(b),
      ownerRating: ownerPub?.ratingAvg ?? 0,
      ownerCompletedReturns: ownerPub?.completedReturns ?? 0,
      pickupCoords: b.pickupCoords ?? owner?.coords ?? DEFAULT_CAMPUS_CENTER,
    };
  };

  const allMappedBooks = db.books.map(mapBook);
  const visibleBooks = allMappedBooks.filter(
    (b) =>
      b.approvalStatus === 'approved' ||
      (user && (b.ownerId === user.id || isOwnerAdmin(user)))
  );
  const students = db.users
    .filter((u) => (!user || u.id !== user.id) && (u.role ?? 'student') === 'student')
    .map(publicUser);
  const wantedBooks = db.wantedBooks ?? [];
  const settings = db.settings;
  const categories = db.categories;

  if (!user) {
    return {
      user: null,
      hasAdmin,
      settings,
      categories,
      books: visibleBooks,
      wantedBooks,
      students,
      requests: [],
      orders: [],
      fines: [],
      notifications: [],
      connections: [],
      messages: [],
    };
  }

  const requests = db.requests
    .filter((r) => r.fromUserId === user.id || r.toUserId === user.id)
    .map((r) => {
      const isIncoming = r.toUserId === user.id;
      return {
        id: r.id,
        bookId: r.bookId,
        bookTitle: r.bookTitle,
        offeredBookId: r.offeredBookId,
        offeredBookTitle: r.offeredBookTitle,
        direction: isIncoming ? 'incoming' : 'outgoing',
        type: r.type,
        counterpartyId: isIncoming ? r.fromUserId : r.toUserId,
        counterpartyName: isIncoming ? r.fromUserName : r.toUserName,
        counterpartyNeighborhood: isIncoming
          ? r.fromNeighborhood
          : r.toNeighborhood,
        deliveryMethod: r.deliveryMethod,
        deliveryAddress: r.deliveryAddress,
        recipientPhone: r.recipientPhone,
        preferredWindow: r.preferredWindow,
        distanceKm: r.distanceKm ?? 4.2,
        deliveryFeeInr: 0,
        returnDays: r.returnDays,
        note: r.note,
        status: r.status,
        createdAt: r.createdAt,
        linkedOrderId: r.linkedOrderId,
      };
    });

  const orders = db.orders
    .filter((o) => o.lenderId === user.id || o.borrowerId === user.id)
    .map((o) => serializeOrder(o, o.lenderId === user.id ? 'lending' : 'borrowing'));

  const fines = db.fines.filter((f) => f.studentId === user.id);

  const notifications = db.notifications.filter(
    (n) => n.recipientId === user.id || (isOwnerAdmin(user) && n.audience === 'admin')
  );

  const connections = db.connections
    .filter((c) => c.fromUserId === user.id || c.toUserId === user.id)
    .map((c) => {
      const peerId = c.fromUserId === user.id ? c.toUserId : c.fromUserId;
      const peer = db.users.find((u) => u.id === peerId);
      return {
        id: c.id,
        peerId,
        peerName: peer?.name ?? 'Student',
        peerDepartment: peer?.department ?? 'General Studies',
        peerYear: peer?.year ?? '',
        peerNeighborhood: peer?.neighborhood ?? '',
        direction: c.toUserId === user.id ? 'incoming' : 'outgoing',
        status: c.status,
        note: c.note,
        createdAt: c.createdAt,
      };
    });

  const messages = db.messages.filter(
    (m) => m.fromUserId === user.id || m.toUserId === user.id
  );

  const payload: Record<string, unknown> = {
    user: selfUser(user),
    hasAdmin,
    settings,
    categories,
    books: visibleBooks,
    wantedBooks,
    students,
    requests,
    orders,
    fines,
    notifications,
    connections,
    messages,
  };

  if (isOwnerAdmin(user)) {
    payload.admin = {
      students: db.users
        .filter((u) => (u.role ?? 'student') === 'student')
        .map((u) => ({
          ...publicUser(u),
          email: u.email,
          uploadedBooksCount: db.books.filter((b) => b.ownerId === u.id).length,
          activeBorrowsCount: db.orders.filter(
            (o) =>
              o.borrowerId === u.id &&
              o.stage !== 'returned' &&
              o.stage !== 'cancelled'
          ).length,
          pendingFinesInr: db.fines
            .filter(
              (f) =>
                f.studentId === u.id &&
                (f.paymentStatus === 'pending' || f.paymentStatus === 'marked_paid')
            )
            .reduce((sum, f) => sum + f.amountInr, 0),
        })),
      allBooks: allMappedBooks,
      allOrders: db.orders.map((o) => serializeOrder(o, 'admin')),
      fines: db.fines,
      emailLog: db.notifications,
    };
  }

  return payload;
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '3mb' }));

// Public + session-aware bootstrap
app.get('/api/bootstrap', (req, res) => {
  const resolved = resolveUser(req);
  res.json(buildUserScopedPayload(resolved?.user ?? null));
});

// Auth routes
app.post('/api/auth/register', (req, res) => {
  const name = strField(req.body?.name, 80);
  const rollNumber = strField(req.body?.rollNumber, 40).toUpperCase();
  const email = strField(req.body?.email, 160).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const department = strField(req.body?.department, 80) || 'Computer Science';
  const year = strField(req.body?.year, 40) || 'Year 1 · Sem 1–2';
  const studyStage: StudyStage = 'college_17_23';
  const neighborhood = strField(req.body?.neighborhood, 80) || 'Main Campus';
  const city = strField(req.body?.city, 80) || 'Hyderabad';

  if (name.length < 2) {
    res.status(400).json({ error: 'Please enter your full name.' });
    return;
  }
  if (rollNumber.length < 4) {
    res.status(400).json({ error: 'Please enter your official college roll number.' });
    return;
  }
  if (!isValidEmail(email)) {
    res.status(400).json({ error: 'Please enter a valid college email address.' });
    return;
  }
  const allowedDomain = db.settings.allowedEmailDomain.toLowerCase().trim();
  if (db.settings.enforceEmailDomain && allowedDomain && !email.endsWith(`@${allowedDomain}`)) {
    res.status(400).json({
      error: `Only students from the same college (@${allowedDomain}) can register.`,
    });
    return;
  }
  if (password.length < 8 || password.length > 128) {
    res
      .status(400)
      .json({ error: 'Password must be between 8 and 128 characters.' });
    return;
  }
  if (email === OWNER_ADMIN_EMAIL) {
    res.status(403).json({
      error: 'This email is reserved for the platform administrator. Use the Admin tab to sign in or finish setup.',
    });
    return;
  }
  if (db.users.some((u) => u.email === email)) {
    res.status(409).json({ error: 'An account with this email already exists. Please sign in.' });
    return;
  }
  if (
    db.users.some(
      (u) => !u.isCommunityProfile && u.rollNumber && u.rollNumber.toUpperCase() === rollNumber
    )
  ) {
    res.status(409).json({
      error: 'An account with this college roll number already exists. Please sign in.',
    });
    return;
  }

  const salt = crypto.randomBytes(16).toString('hex');
  const hash = hashPassword(password, salt);

  const newUser: StoredUser = {
    id: createId('stu'),
    name,
    rollNumber,
    email,
    role: 'student',
    emailVerified: true,
    suspended: false,
    department,
    year,
    studyStage,
    neighborhood,
    city,
    bio: `${department} student (${year}) exchanging college books.`,
    interests: [department, 'Study Books'],
    coords: { ...DEFAULT_CAMPUS_CENTER, label: neighborhood },
    defaultAddress: `${neighborhood}, ${city}`,
    phone: '',
    savedBookIds: [],
    cart: [],
    ratingSum: 0,
    ratingCount: 0,
    completedReturns: 0,
    onTimeReturns: 0,
    passwordSalt: salt,
    passwordHash: hash,
    createdAt: new Date().toISOString(),
    isCommunityProfile: false,
  };

  db.users.push(newUser);
  notifyAdmins(
    'new_student',
    `New student registered: ${newUser.name}`,
    `${newUser.name}${rollNumber ? ` (${rollNumber}, ${department})` : ` (${department})`} registered with ${newUser.email}.`,
    `[Admin Alert] New student registration — ${newUser.name}`
  );
  saveDb(db);

  const token = createSession(newUser.id);
  res.status(201).json({
    token,
    ...buildUserScopedPayload(newUser),
  });
});

app.post('/api/auth/setup-admin', (req, res) => {
  if (db.users.some((u) => isOwnerAdmin(u))) {
    res.status(403).json({
      error: 'An administrator account already exists. Sign in via Admin Login.',
    });
    return;
  }
  const name = strField(req.body?.name, 80);
  const email = strField(req.body?.email, 160).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const collegeName = strField(req.body?.collegeName, 120);
  const allowedEmailDomain = strField(req.body?.allowedEmailDomain, 100)
    .toLowerCase()
    .replace(/^@/, '');

  if (name.length < 2) {
    res.status(400).json({ error: 'Please enter the administrator name.' });
    return;
  }
  if (!isValidEmail(email)) {
    res.status(400).json({ error: 'Please enter a valid admin email address.' });
    return;
  }
  if (email !== OWNER_ADMIN_EMAIL) {
    res.status(403).json({
      error: 'Only the authorized platform owner can initialize the administrator account.',
    });
    return;
  }
  if (password.length < 8 || password.length > 128) {
    res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });
    return;
  }
  if (db.users.some((u) => u.email === email)) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  if (collegeName) db.settings.collegeName = collegeName;
  if (allowedEmailDomain && allowedEmailDomain.includes('.')) {
    db.settings.allowedEmailDomain = allowedEmailDomain;
  }

  const salt = crypto.randomBytes(16).toString('hex');
  const hash = hashPassword(password, salt);
  const adminUser: StoredUser = {
    id: createId('adm'),
    name,
    rollNumber: 'ADMIN',
    email,
    role: 'admin',
    emailVerified: true,
    suspended: false,
    department: 'Administration',
    year: 'Staff',
    studyStage: 'college_17_23',
    neighborhood: 'Central Library Office',
    city: 'Hyderabad',
    bio: 'Platform administrator managing students, book approvals, campus deliveries, and returns.',
    interests: ['Library Operations'],
    coords: { ...DEFAULT_CAMPUS_CENTER, label: 'Admin Office' },
    defaultAddress: 'Central Library Admin Desk',
    phone: '',
    savedBookIds: [],
    cart: [],
    ratingSum: 0,
    ratingCount: 0,
    completedReturns: 0,
    onTimeReturns: 0,
    passwordSalt: salt,
    passwordHash: hash,
    createdAt: new Date().toISOString(),
    isCommunityProfile: false,
  };

  db.users.push(adminUser);
  pushNotification({
    recipientId: adminUser.id,
    recipientEmail: adminUser.email,
    audience: 'admin',
    type: 'admin_welcome',
    title: 'Admin console activated',
    body: `You are configured as administrator for ${db.settings.collegeName} (@${db.settings.allowedEmailDomain}).`,
    emailSubject: `[${db.settings.collegeName}] Administrator account created`,
  });
  saveDb(db);

  const token = createSession(adminUser.id);
  res.status(201).json({ token, ...buildUserScopedPayload(adminUser) });
});

app.post('/api/auth/verify-email', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (user.emailVerified) {
    res.json(buildUserScopedPayload(user));
    return;
  }
  const otp = strField(req.body?.otp, 12).replace(/\D/g, '');
  if (!otp || otp.length !== 6 || !user.verificationOtp || otp !== user.verificationOtp) {
    res.status(400).json({ error: 'Invalid 6-digit verification code. Check your email log or resend OTP.' });
    return;
  }
  user.emailVerified = true;
  user.verificationOtp = undefined;
  pushNotification({
    recipientId: user.id,
    recipientEmail: user.email,
    audience: 'student',
    type: 'email_verified',
    title: 'College email verified',
    body: `Your email ${user.email} is now verified. You have full access to borrow, exchange, and upload books.`,
    emailSubject: `[${db.settings.collegeName}] Email verified`,
  });
  saveDb(db);
  res.json(buildUserScopedPayload(user));
});

app.post('/api/auth/resend-otp', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (user.emailVerified) {
    res.json(buildUserScopedPayload(user));
    return;
  }
  const otp = createEmailOtp();
  user.verificationOtp = otp;
  pushNotification({
    recipientId: user.id,
    recipientEmail: user.email,
    audience: 'student',
    type: 'email_otp',
    title: 'New verification OTP sent',
    body: `Your fresh 6-digit college email verification OTP is ${otp}.`,
    emailSubject: `[${db.settings.collegeName}] Verification OTP: ${otp}`,
  });
  saveDb(db);
  res.json({
    verificationOtpPreview: otp,
    ...buildUserScopedPayload(user),
  });
});

app.post('/api/auth/login', (req, res) => {
  const email = strField(req.body?.email, 160).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!email || !password) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }

  if (req.body?.requireRole === 'admin' && email !== OWNER_ADMIN_EMAIL) {
    res.status(403).json({
      error: 'Admin access is restricted to the authorized platform owner.',
    });
    return;
  }

  const user = db.users.find((u) => u.email === email && !u.isCommunityProfile);
  if (!user || !verifyPassword(password, user.passwordSalt, user.passwordHash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }
  if (user.suspended) {
    res.status(403).json({
      error: 'Your account has been suspended by the administrator.',
    });
    return;
  }
  if (req.body?.requireRole === 'admin' && !isOwnerAdmin(user)) {
    res.status(403).json({
      error: 'Admin access is restricted to the authorized platform owner.',
    });
    return;
  }

  const token = createSession(user.id);
  res.json({ token, ...buildUserScopedPayload(user) });
});

app.post('/api/auth/logout', (req, res) => {
  const token = extractToken(req);
  if (token) sessions.delete(token);
  res.json({ ok: true });
});

app.patch('/api/profile', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const name = strField(req.body?.name, 80);
  const rollNumber = strField(req.body?.rollNumber, 40).toUpperCase();
  const department = strField(req.body?.department, 80);
  const year = strField(req.body?.year, 40);
  const neighborhood = strField(req.body?.neighborhood, 80);
  const city = strField(req.body?.city, 80);
  const bio = strField(req.body?.bio, 260);
  const defaultAddress = strField(req.body?.defaultAddress, 200);
  const phone = strField(req.body?.phone, 40);

  if (name) user.name = name;
  if (rollNumber) user.rollNumber = rollNumber;
  if (department) user.department = department;
  if (year) user.year = year;
  if (VALID_STUDY_STAGES.includes(req.body?.studyStage)) {
    user.studyStage = req.body.studyStage;
  }
  if (neighborhood) user.neighborhood = neighborhood;
  if (city) user.city = city;
  if (typeof req.body?.bio === 'string') user.bio = bio;
  if (typeof req.body?.defaultAddress === 'string') {
    user.defaultAddress = defaultAddress;
  }
  if (typeof req.body?.phone === 'string') user.phone = phone;

  for (const b of db.books) {
    if (b.ownerId === user.id) {
      b.ownerName = user.name;
      b.ownerDepartment = user.department;
      b.ownerNeighborhood = user.neighborhood;
    }
  }

  saveDb(db);
  res.json(buildUserScopedPayload(user));
});

// Books CRUD
app.post('/api/books', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const title = strField(req.body?.title, 140);
  const author = strField(req.body?.author, 120);
  const category: BookCategory =
    req.body?.category === 'academic' ? 'academic' : 'non_academic';
  const studyStage: StudyStage = VALID_STUDY_STAGES.includes(req.body?.studyStage)
    ? req.body.studyStage
    : inferStudyStage(user);
  const genre = strField(req.body?.genre, 60) || 'General';
  const semester = strField(req.body?.semester, 40) || undefined;
  const courseCode = strField(req.body?.courseCode, 24) || undefined;
  const edition = strField(req.body?.edition, 40) || undefined;
  const isbn = strField(req.body?.isbn, 32);
  const yearNum = Math.min(2030, Math.max(1800, Number(req.body?.year) || 2024));
  const pagesNum = Math.min(5000, Math.max(1, Number(req.body?.pages) || 200));
  const binding: BookBinding = VALID_BINDINGS.includes(req.body?.binding)
    ? req.body.binding
    : 'Paperback';
  const condition: BookCondition = VALID_CONDITIONS.includes(req.body?.condition)
    ? req.body.condition
    : 'Very Good';
  const mode: AvailabilityMode = VALID_MODES.includes(req.body?.mode)
    ? req.body.mode
    : 'both';
  const defaultDays = db.settings.defaultBorrowDays || 15;
  const returnDays = [7, 14, 15, 21, 30, 60].includes(Number(req.body?.returnDays))
    ? Number(req.body.returnDays)
    : defaultDays;
  const deliveryMethodsRaw: unknown[] = Array.isArray(req.body?.deliveryMethods)
    ? req.body.deliveryMethods
    : [];
  const deliveryMethods = deliveryMethodsRaw.filter((m): m is DeliveryMethod =>
    VALID_METHODS.includes(m as DeliveryMethod)
  );
  const clothTheme: ClothTheme = VALID_THEMES.includes(req.body?.clothTheme)
    ? req.body.clothTheme
    : 'forest';

  if (!title || !author) {
    res.status(400).json({ error: 'Book title and author are required.' });
    return;
  }
  if (deliveryMethods.length === 0) {
    res.status(400).json({ error: 'Select at least one delivery option.' });
    return;
  }

  // Every student upload requires admin approval before appearing in Explore, cart, or requests.
  const needsApproval = !isOwnerAdmin(user);
  const approvalStatus: BookApprovalStatus = needsApproval ? 'pending' : 'approved';

  const newBook: StoredBook = {
    id: createId('book'),
    title,
    author,
    category,
    studyStage,
    genre,
    semester: category === 'academic' ? semester : undefined,
    courseCode: category === 'academic' ? courseCode : undefined,
    edition,
    year: yearNum,
    pages: pagesNum,
    isbn,
    binding,
    condition,
    conditionNotes:
      strField(req.body?.conditionNotes, 240) ||
      'Clean pages, ready for student exchange.',
    description:
      strField(req.body?.description, 600) ||
      `Posted by ${user.name} (${user.department}).`,
    mode,
    status: 'available',
    approvalStatus,
    returnDays,
    deliveryMethods,
    ownerId: user.id,
    ownerName: user.name,
    ownerDepartment: user.department,
    ownerNeighborhood:
      strField(req.body?.ownerNeighborhood, 80) || user.neighborhood,
    pickupCoords: sanitizeCoords(req.body?.pickupCoords) ??
      user.coords ?? { ...DEFAULT_CAMPUS_CENTER, label: user.neighborhood },
    coverImage: sanitizeImageUrl(req.body?.coverImage),
    clothTheme,
    postedAt: new Date().toISOString(),
    timesCirculated: 0,
  };

  db.books.unshift(newBook);
  pushNotification({
    recipientId: user.id,
    recipientEmail: user.email,
    audience: 'student',
    type: 'book_upload',
    title: needsApproval ? `Book submitted for approval: ${title}` : `Book listed: ${title}`,
    body: needsApproval
      ? `Your listing "${title}" is pending admin approval before appearing in the catalog.`
      : `Your listing "${title}" is now live in the ${genre} category.`,
    emailSubject: `[${db.settings.collegeName}] Listing uploaded — ${title}`,
  });
  if (needsApproval) {
    notifyAdmins(
      'book_approval_needed',
      `Book awaiting approval: ${title}`,
      `${user.name} uploaded "${title}" (${genre}). Review it in the Admin Dashboard.`,
      `[Admin Alert] Book approval required — ${title}`
    );
  }
  saveDb(db);
  res.status(201).json(buildUserScopedPayload(user));
});

app.patch('/api/books/:id', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const book = db.books.find((b) => b.id === req.params.id);
  if (!book) {
    res.status(404).json({ error: 'Book not found.' });
    return;
  }
  if (book.ownerId !== user.id) {
    res.status(403).json({ error: 'You can only edit your own listings.' });
    return;
  }

  if (typeof req.body?.status === 'string') {
    if (
      (req.body.status === 'available' || req.body.status === 'paused') &&
      (book.status === 'available' || book.status === 'paused')
    ) {
      book.status = req.body.status;
    }
  }
  if (typeof req.body?.title === 'string' && req.body.title.trim()) {
    book.title = strField(req.body.title, 140);
  }
  if (typeof req.body?.author === 'string' && req.body.author.trim()) {
    book.author = strField(req.body.author, 120);
  }
  if (req.body?.category === 'academic' || req.body?.category === 'non_academic') {
    book.category = req.body.category;
  }
  if (VALID_STUDY_STAGES.includes(req.body?.studyStage)) {
    book.studyStage = req.body.studyStage;
  }
  if (typeof req.body?.genre === 'string') {
    book.genre = strField(req.body.genre, 60) || book.genre;
  }
  if (typeof req.body?.semester === 'string') {
    book.semester =
      book.category === 'academic' ? strField(req.body.semester, 40) || undefined : undefined;
  }
  if (typeof req.body?.courseCode === 'string') {
    book.courseCode =
      book.category === 'academic'
        ? strField(req.body.courseCode, 24) || undefined
        : undefined;
  }
  if (typeof req.body?.edition === 'string') {
    book.edition = strField(req.body.edition, 40) || undefined;
  }
  if (typeof req.body?.isbn === 'string') book.isbn = strField(req.body.isbn, 32);
  if (typeof req.body?.year !== 'undefined') {
    book.year = Math.min(2030, Math.max(1800, Number(req.body.year) || book.year));
  }
  if (typeof req.body?.pages !== 'undefined') {
    book.pages = Math.min(5000, Math.max(1, Number(req.body.pages) || book.pages));
  }
  if (VALID_BINDINGS.includes(req.body?.binding)) book.binding = req.body.binding;
  if (VALID_CONDITIONS.includes(req.body?.condition)) {
    book.condition = req.body.condition;
  }
  if (typeof req.body?.conditionNotes === 'string') {
    book.conditionNotes = strField(req.body.conditionNotes, 240);
  }
  if (typeof req.body?.description === 'string') {
    book.description = strField(req.body.description, 600);
  }
  if (VALID_MODES.includes(req.body?.mode)) book.mode = req.body.mode;
  if ([7, 14, 15, 21, 30, 60].includes(Number(req.body?.returnDays))) {
    book.returnDays = Number(req.body.returnDays);
  }
  if (Array.isArray(req.body?.deliveryMethods)) {
    const clean = req.body.deliveryMethods.filter((m: unknown): m is DeliveryMethod =>
      VALID_METHODS.includes(m as DeliveryMethod)
    );
    if (clean.length > 0) book.deliveryMethods = clean;
  }
  if (VALID_THEMES.includes(req.body?.clothTheme)) {
    book.clothTheme = req.body.clothTheme;
  }
  if (req.body?.coverImage === null || req.body?.coverImage === '') {
    book.coverImage = undefined;
  } else if (typeof req.body?.coverImage === 'string') {
    const sanitized = sanitizeImageUrl(req.body.coverImage);
    if (sanitized) book.coverImage = sanitized;
  }
  if (typeof req.body?.ownerNeighborhood === 'string' && req.body.ownerNeighborhood.trim()) {
    book.ownerNeighborhood = strField(req.body.ownerNeighborhood, 80);
  }

  // If a student edits a rejected book or modifies core listing content, send it back for admin approval.
  const editedCoreContent =
    typeof req.body?.title === 'string' ||
    typeof req.body?.author === 'string' ||
    typeof req.body?.category === 'string' ||
    typeof req.body?.genre === 'string' ||
    typeof req.body?.description === 'string' ||
    typeof req.body?.conditionNotes === 'string' ||
    typeof req.body?.coverImage !== 'undefined' ||
    typeof req.body?.isbn === 'string';
  if (!isOwnerAdmin(user) && (book.approvalStatus === 'rejected' || editedCoreContent)) {
    book.approvalStatus = 'pending';
    book.rejectionReason = undefined;
    pushNotification({
      recipientId: user.id,
      recipientEmail: user.email,
      audience: 'student',
      type: 'book_upload',
      title: `Listing sent for re-approval: ${book.title}`,
      body: `Your updates to "${book.title}" are pending admin approval before appearing in the catalog.`,
      emailSubject: `[${db.settings.collegeName}] Listing updated — ${book.title}`,
    });
    notifyAdmins(
      'book_approval_needed',
      `Updated book awaiting approval: ${book.title}`,
      `${user.name} updated "${book.title}" (${book.genre}). Review it in the Admin Dashboard.`,
      `[Admin Alert] Updated book approval required — ${book.title}`
    );
  }

  saveDb(db);
  res.json(buildUserScopedPayload(user));
});

app.delete('/api/books/:id', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const idx = db.books.findIndex((b) => b.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Book not found.' });
    return;
  }
  if (db.books[idx].ownerId !== user.id) {
    res.status(403).json({ error: 'You can only remove your own listings.' });
    return;
  }
  if (db.books[idx].status === 'on_loan') {
    res.status(400).json({ error: 'Verify return before removing this copy.' });
    return;
  }
  db.books.splice(idx, 1);
  saveDb(db);
  res.json(buildUserScopedPayload(user));
});

app.post('/api/books/:id/save', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const book = db.books.find((b) => b.id === req.params.id);
  if (!book) {
    res.status(404).json({ error: 'Book not found.' });
    return;
  }
  const current = Array.isArray(user.savedBookIds) ? [...user.savedBookIds] : [];
  const existingIdx = current.indexOf(book.id);
  if (existingIdx >= 0) {
    current.splice(existingIdx, 1);
  } else {
    current.unshift(book.id);
  }
  user.savedBookIds = current;
  saveDb(db);
  res.json(buildUserScopedPayload(user));
});

// Wanted books / reverse request board
app.post('/api/wanted', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const title = strField(req.body?.title, 140);
  const author = strField(req.body?.author, 120) || 'Any edition';
  const category: BookCategory =
    req.body?.category === 'academic' ? 'academic' : 'non_academic';
  const studyStage: StudyStage = VALID_STUDY_STAGES.includes(req.body?.studyStage)
    ? req.body.studyStage
    : inferStudyStage(user);
  const subject = strField(req.body?.subject, 60) || 'General';
  const semester = strField(req.body?.semester, 40) || undefined;
  const urgencyRaw = req.body?.urgency;
  const urgency: 'exam_week' | 'this_month' | 'flexible' =
    urgencyRaw === 'exam_week' || urgencyRaw === 'this_month' || urgencyRaw === 'flexible'
      ? urgencyRaw
      : 'this_month';
  const note = strField(req.body?.note, 320);

  if (!title) {
    res.status(400).json({ error: 'Please enter the book title you need.' });
    return;
  }

  const wanted: StoredWantedBook = {
    id: createId('want'),
    title,
    author,
    category,
    studyStage,
    subject,
    semester: category === 'academic' ? semester : undefined,
    urgency,
    note: note || `Looking to borrow or exchange this copy around ${user.neighborhood}.`,
    requesterId: user.id,
    requesterName: user.name,
    requesterDepartment: user.department,
    requesterNeighborhood: user.neighborhood,
    status: 'open',
    createdAt: new Date().toISOString(),
  };

  db.wantedBooks.unshift(wanted);
  saveDb(db);
  res.status(201).json(buildUserScopedPayload(user));
});

app.delete('/api/wanted/:id', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const idx = db.wantedBooks.findIndex((w) => w.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Wanted request not found.' });
    return;
  }
  if (db.wantedBooks[idx].requesterId !== user.id) {
    res.status(403).json({ error: 'You can only remove your own wanted requests.' });
    return;
  }
  db.wantedBooks.splice(idx, 1);
  saveDb(db);
  res.json(buildUserScopedPayload(user));
});

app.post('/api/wanted/:id/offer', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const wanted = db.wantedBooks.find((w) => w.id === req.params.id);
  if (!wanted) {
    res.status(404).json({ error: 'Wanted request not found.' });
    return;
  }
  if (wanted.requesterId === user.id) {
    res.status(400).json({ error: 'You cannot offer a copy on your own request.' });
    return;
  }
  const requester = db.users.find((u) => u.id === wanted.requesterId);
  if (!requester) {
    res.status(404).json({ error: 'Requester profile not found.' });
    return;
  }
  const note =
    strField(req.body?.note, 500) ||
    `Hi ${requester.name}, I have a copy of "${wanted.title}" ready to exchange or lend via FolioLoop.`;

  let conn = db.connections.find(
    (c) =>
      (c.fromUserId === user.id && c.toUserId === requester.id) ||
      (c.fromUserId === requester.id && c.toUserId === user.id)
  );
  if (!conn) {
    conn = {
      id: createId('conn'),
      fromUserId: user.id,
      toUserId: requester.id,
      status: requester.isCommunityProfile ? 'accepted' : 'pending',
      note: `Offered copy for wanted book: ${wanted.title}`,
      createdAt: new Date().toISOString(),
    };
    db.connections.unshift(conn);
  } else if (conn.status === 'declined') {
    conn.status = requester.isCommunityProfile ? 'accepted' : 'pending';
  }

  db.messages.push({
    id: createId('msg'),
    fromUserId: user.id,
    toUserId: requester.id,
    body: `[Re: Wanted "${wanted.title}"] ${note}`,
    createdAt: new Date().toISOString(),
  });

  if (req.body?.markFulfilled === true) {
    wanted.status = 'fulfilled';
  }

  saveDb(db);
  res.status(201).json({
    ...buildUserScopedPayload(user),
    requesterId: requester.id,
  });
});

// Shopping Cart (multi-book borrow / exchange / donation checkout)
app.post('/api/cart', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const bookId = strField(req.body?.bookId, 80);
  const rawMode = req.body?.mode ?? req.body?.type;
  const mode: 'borrow' | 'exchange' | 'donate' =
    rawMode === 'exchange' || rawMode === 'donate' || rawMode === 'borrow'
      ? rawMode
      : 'borrow';
  const offeredBookId = strField(req.body?.offeredBookId, 80) || undefined;

  const book = db.books.find((b) => b.id === bookId);
  if (!book || book.status !== 'available' || book.approvalStatus !== 'approved') {
    res.status(400).json({ error: 'This book must be approved by admin before it can be added to cart.' });
    return;
  }
  if (book.ownerId === user.id) {
    res.status(400).json({ error: 'You cannot add your own listing to the cart.' });
    return;
  }
  if (!Array.isArray(user.cart)) user.cart = [];
  if (user.cart.some((c) => c.bookId === book.id)) {
    res.status(400).json({ error: 'This book is already in your cart.' });
    return;
  }
  let validOfferedId: string | undefined;
  if (mode === 'exchange' && offeredBookId) {
    const offered = db.books.find(
      (b) =>
        b.id === offeredBookId &&
        b.ownerId === user.id &&
        b.status === 'available' &&
        b.approvalStatus === 'approved'
    );
    if (offered) validOfferedId = offered.id;
  }
  user.cart.push({
    id: createId('crt'),
    bookId: book.id,
    mode,
    offeredBookId: validOfferedId,
    addedAt: new Date().toISOString(),
  });
  saveDb(db);
  res.status(201).json(buildUserScopedPayload(user));
});

app.delete('/api/cart/:itemId', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (!Array.isArray(user.cart)) user.cart = [];
  user.cart = user.cart.filter(
    (c) => c.id !== req.params.itemId && c.bookId !== req.params.itemId
  );
  saveDb(db);
  res.json(buildUserScopedPayload(user));
});

app.post('/api/cart/checkout', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const cart = Array.isArray(user.cart) ? user.cart : [];
  if (cart.length === 0) {
    res.status(400).json({ error: 'Your cart is empty.' });
    return;
  }
  const deliveryMethod: DeliveryMethod = VALID_METHODS.includes(req.body?.deliveryMethod)
    ? req.body.deliveryMethod
    : 'courier';
  const deliveryAddress = strField(req.body?.deliveryAddress, 220);
  const recipientPhone = strField(req.body?.recipientPhone, 40);
  const preferredWindow = strField(req.body?.preferredWindow, 80) || 'Afternoon (1 PM – 5 PM)';
  const note = strField(req.body?.note, 400);
  if (!deliveryAddress || !recipientPhone) {
    res.status(400).json({ error: 'Delivery location and phone number are required.' });
    return;
  }

  const nowIso = new Date().toISOString();
  const defaultDays = db.settings.defaultBorrowDays || 15;
  const createdIds: string[] = [];
  const skippedTitles: string[] = [];
  const requestedKm = Number(req.body?.distanceKm);
  const dropoffCoords: GeoPoint = sanitizeCoords(req.body?.dropoffCoords) ??
    user.coords ?? {
      lat: Number((DEFAULT_CAMPUS_CENTER.lat - 0.032).toFixed(5)),
      lng: Number((DEFAULT_CAMPUS_CENTER.lng - 0.024).toFixed(5)),
      label: user.neighborhood,
    };

  for (const item of cart) {
    const book = db.books.find((b) => b.id === item.bookId);
    if (
      !book ||
      book.status !== 'available' ||
      book.ownerId === user.id ||
      book.approvalStatus !== 'approved'
    ) {
      skippedTitles.push(book?.title ?? item.bookId);
      continue;
    }
    const owner = db.users.find((u) => u.id === book.ownerId);
    const pickupCoords: GeoPoint = book.pickupCoords ??
      owner?.coords ?? { ...DEFAULT_CAMPUS_CENTER, label: book.ownerNeighborhood };
    const distanceKm =
      Number.isFinite(requestedKm) && requestedKm >= 0.5 && requestedKm <= 200
        ? Math.round(requestedKm * 10) / 10
        : calcDistanceKm(pickupCoords, dropoffCoords);
    const deliveryFeeInr = calcDeliveryFeeInr(distanceKm, deliveryMethod);
    const requestId = createId('req');
    const returnDays = book.returnDays || defaultDays;
    const itemType: RequestType = item.mode;
    const offeredBook =
      itemType === 'exchange' && item.offeredBookId
        ? db.books.find(
            (b) => b.id === item.offeredBookId && b.ownerId === user.id && b.status === 'available'
          )
        : undefined;

    const newRequest: StoredRequest = {
      id: requestId,
      bookId: book.id,
      bookTitle: book.title,
      offeredBookId: offeredBook?.id,
      offeredBookTitle: offeredBook?.title,
      fromUserId: user.id,
      fromUserName: user.name,
      fromNeighborhood: user.neighborhood,
      toUserId: book.ownerId,
      toUserName: book.ownerName,
      toNeighborhood: book.ownerNeighborhood,
      type: itemType,
      deliveryMethod,
      deliveryAddress,
      recipientPhone,
      preferredWindow,
      distanceKm,
      deliveryFeeInr,
      returnDays,
      note,
      status: 'pending',
      createdAt: nowIso,
    };

    if (owner?.isCommunityProfile) {
      const orderId = createId('ord');
      const newOrder: StoredOrder = {
        id: orderId,
        trackingCode: createTrackingCode(),
        requestId,
        bookId: book.id,
        bookTitle: book.title,
        bookAuthor: book.author,
        offeredBookTitle: offeredBook?.title,
        type: itemType,
        lenderId: book.ownerId,
        lenderName: book.ownerName,
        borrowerId: user.id,
        borrowerName: user.name,
        deliveryMethod,
        deliveryAddress,
        recipientPhone,
        distanceKm,
        deliveryFeeInr,
        pickupCoords,
        dropoffCoords,
        courierCoords: pickupCoords,
        routeProgress: 12,
        lastLocationUpdate: nowIso,
        handoverOtp: createOtp(),
        returnOtp: createOtp(),
        handoverVerified: false,
        stage: 'packed',
        dispatchDate: nowIso,
        estimatedDelivery: addDaysIso(nowIso, 2),
        dueDate: addDaysIso(nowIso, returnDays + 2),
        extensionsUsed: 0,
        history: [
          {
            stage: 'packed',
            label: DELIVERY_STAGE_LABELS.packed,
            timestamp: nowIso,
            note: `Order confirmed (${DELIVERY_METHOD_LABELS[deliveryMethod].toLowerCase()}). Return due ${defaultDays} days after delivery.`,
          },
        ],
      };
      newRequest.status = 'accepted';
      newRequest.linkedOrderId = orderId;
      book.status = 'on_loan';
      book.timesCirculated += 1;
      if (offeredBook) {
        offeredBook.status = 'on_loan';
        offeredBook.timesCirculated += 1;
      }
      db.orders.unshift(newOrder);
    } else if (owner) {
      pushNotification({
        recipientId: owner.id,
        recipientEmail: owner.email,
        audience: 'student',
        type: 'request_received',
        title: `New ${itemType} request: ${book.title}`,
        body: `${user.name} requested "${book.title}" via ${DELIVERY_METHOD_LABELS[deliveryMethod]}.`,
        emailSubject: `[${db.settings.collegeName}] New book request — ${book.title}`,
      });
    }

    db.requests.unshift(newRequest);
    createdIds.push(requestId);
  }

  user.cart = [];
  if (createdIds.length === 0) {
    saveDb(db);
    res.status(400).json({
      error: 'None of the books in your cart are still available.',
      skippedTitles,
    });
    return;
  }

  pushNotification({
    recipientId: user.id,
    recipientEmail: user.email,
    audience: 'student',
    type: 'order_placed',
    title: `Order confirmed (${createdIds.length} book${createdIds.length === 1 ? '' : 's'})`,
    body: `Your cart checkout created ${createdIds.length} borrowing request(s). Return policy: ${defaultDays} days from delivery date.`,
    emailSubject: `[${db.settings.collegeName}] Borrowing order confirmed`,
  });
  notifyAdmins(
    'new_order',
    `New cart checkout: ${createdIds.length} book(s)`,
    `${user.name} placed a checkout request for ${createdIds.length} book(s).`,
    `[Admin Alert] New order placed by ${user.name}`
  );
  saveDb(db);
  res.status(201).json({
    createdCount: createdIds.length,
    skippedTitles,
    ...buildUserScopedPayload(user),
  });
});

// Exchange & borrow requests
app.post('/api/requests', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const bookId = strField(req.body?.bookId, 80);
  const rawType = req.body?.type;
  const type: RequestType =
    rawType === 'exchange' || rawType === 'donate' || rawType === 'borrow'
      ? rawType
      : 'borrow';
  const offeredBookId = strField(req.body?.offeredBookId, 80) || undefined;
  const deliveryMethod: DeliveryMethod = VALID_METHODS.includes(req.body?.deliveryMethod)
    ? req.body.deliveryMethod
    : 'courier';
  const deliveryAddress = strField(req.body?.deliveryAddress, 220);
  const recipientPhone = strField(req.body?.recipientPhone, 40);
  const preferredWindow = strField(req.body?.preferredWindow, 80) || 'Afternoon (1 PM – 5 PM)';
  const note = strField(req.body?.note, 400);

  const book = db.books.find((b) => b.id === bookId);
  if (!book || book.status !== 'available' || book.approvalStatus !== 'approved') {
    res.status(400).json({ error: 'This book is pending admin approval or not currently available.' });
    return;
  }
  if (book.ownerId === user.id) {
    res.status(400).json({ error: 'You cannot request your own listing.' });
    return;
  }
  if (!deliveryAddress || !recipientPhone) {
    res.status(400).json({ error: 'Delivery location and phone are required.' });
    return;
  }

  let offeredBook: StoredBook | undefined;
  if (type === 'exchange') {
    offeredBook = db.books.find(
      (b) =>
        b.id === offeredBookId &&
        b.ownerId === user.id &&
        b.status === 'available' &&
        b.approvalStatus === 'approved'
    );
    if (!offeredBook) {
      res.status(400).json({ error: 'Select one of your approved, available books to swap.' });
      return;
    }
  }

  const requestId = createId('req');
  const nowIso = new Date().toISOString();
  const owner = db.users.find((u) => u.id === book.ownerId);
  const pickupCoords: GeoPoint = book.pickupCoords ??
    owner?.coords ?? { ...DEFAULT_CAMPUS_CENTER, label: book.ownerNeighborhood };
  const dropoffCoords: GeoPoint = sanitizeCoords(req.body?.dropoffCoords) ??
    user.coords ?? {
      lat: Number((DEFAULT_CAMPUS_CENTER.lat - 0.032).toFixed(5)),
      lng: Number((DEFAULT_CAMPUS_CENTER.lng - 0.024).toFixed(5)),
      label: user.neighborhood,
    };
  const requestedKm = Number(req.body?.distanceKm);
  const distanceKm =
    Number.isFinite(requestedKm) && requestedKm >= 0.5 && requestedKm <= 200
      ? Math.round(requestedKm * 10) / 10
      : calcDistanceKm(pickupCoords, dropoffCoords);
  const deliveryFeeInr = calcDeliveryFeeInr(distanceKm, deliveryMethod);
  const defaultDays = db.settings.defaultBorrowDays || 15;
  const returnDays = book.returnDays || defaultDays;

  const newRequest: StoredRequest = {
    id: requestId,
    bookId: book.id,
    bookTitle: book.title,
    offeredBookId: offeredBook?.id,
    offeredBookTitle: offeredBook?.title,
    fromUserId: user.id,
    fromUserName: user.name,
    fromNeighborhood: user.neighborhood,
    toUserId: book.ownerId,
    toUserName: book.ownerName,
    toNeighborhood: book.ownerNeighborhood,
    type,
    deliveryMethod,
    deliveryAddress,
    recipientPhone,
    preferredWindow,
    distanceKm,
    deliveryFeeInr,
    returnDays,
    note,
    status: 'pending',
    createdAt: nowIso,
  };

  if (owner?.isCommunityProfile) {
    const orderId = createId('ord');
    const newOrder: StoredOrder = {
      id: orderId,
      trackingCode: createTrackingCode(),
      requestId,
      bookId: book.id,
      bookTitle: book.title,
      bookAuthor: book.author,
      offeredBookId: offeredBook?.id,
      offeredBookTitle: offeredBook?.title,
      type,
      lenderId: book.ownerId,
      lenderName: book.ownerName,
      borrowerId: user.id,
      borrowerName: user.name,
      deliveryMethod,
      deliveryAddress,
      recipientPhone,
      distanceKm,
      deliveryFeeInr,
      pickupCoords,
      dropoffCoords,
      courierCoords: pickupCoords,
      routeProgress: 12,
      lastLocationUpdate: nowIso,
      handoverOtp: createOtp(),
      returnOtp: createOtp(),
      handoverVerified: false,
      stage: 'packed',
      dispatchDate: nowIso,
      estimatedDelivery: addDaysIso(nowIso, 2),
      dueDate: addDaysIso(nowIso, returnDays + 2),
      extensionsUsed: 0,
      history: [
        {
          stage: 'packed',
          label: DELIVERY_STAGE_LABELS.packed,
          timestamp: nowIso,
          note: `Accepted for ${DELIVERY_METHOD_LABELS[deliveryMethod].toLowerCase()}. Return due ${returnDays} days after delivery.`,
        },
      ],
    };
    newRequest.status = 'accepted';
    newRequest.linkedOrderId = orderId;
    book.status = 'on_loan';
    book.timesCirculated += 1;
    if (offeredBook) {
      offeredBook.status = 'on_loan';
      offeredBook.timesCirculated += 1;
    }
    declineCompetingRequests([book.id, offeredBook?.id], requestId);
    db.orders.unshift(newOrder);
  } else if (owner) {
    pushNotification({
      recipientId: owner.id,
      recipientEmail: owner.email,
      audience: 'student',
      type: 'request_received',
      title: `New ${type} request: ${book.title}`,
      body: `${user.name} sent a ${type} request for "${book.title}".`,
      emailSubject: `[${db.settings.collegeName}] New book request — ${book.title}`,
    });
  }

  db.requests.unshift(newRequest);
  pushNotification({
    recipientId: user.id,
    recipientEmail: user.email,
    audience: 'student',
    type: 'order_placed',
    title: `Request submitted: ${book.title}`,
    body: `Your ${type} request for "${book.title}" is logged. Standard return window: ${defaultDays} days after delivery.`,
    emailSubject: `[${db.settings.collegeName}] Request submitted — ${book.title}`,
  });
  notifyAdmins(
    'new_order',
    `New ${type} request: ${book.title}`,
    `${user.name} requested "${book.title}" from ${book.ownerName}.`,
    `[Admin Alert] New ${type} request — ${book.title}`
  );
  saveDb(db);
  res.status(201).json({
    ...buildUserScopedPayload(user),
    autoOrderId: newRequest.linkedOrderId ?? null,
  });
});

app.post('/api/requests/:id/respond', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const request = db.requests.find((r) => r.id === req.params.id);
  if (!request) {
    res.status(404).json({ error: 'Request not found.' });
    return;
  }
  if (request.toUserId !== user.id) {
    res.status(403).json({ error: 'Only the book owner can respond to this request.' });
    return;
  }
  if (request.status !== 'pending') {
    res.status(400).json({ error: 'This request has already been handled.' });
    return;
  }

  const decision = req.body?.decision === 'accept' ? 'accept' : 'decline';
  if (decision === 'decline') {
    request.status = 'declined';
    const requester = db.users.find((u) => u.id === request.fromUserId);
    if (requester) {
      pushNotification({
        recipientId: requester.id,
        recipientEmail: requester.email,
        audience: 'student',
        type: 'request_declined',
        title: `Request declined: ${request.bookTitle}`,
        body: `${user.name} declined your ${request.type} request for "${request.bookTitle}".`,
        emailSubject: `[${db.settings.collegeName}] Request declined — ${request.bookTitle}`,
      });
    }
    saveDb(db);
    res.json(buildUserScopedPayload(user));
    return;
  }

  const book = db.books.find((b) => b.id === request.bookId);
  if (!book || book.status !== 'available') {
    res.status(400).json({ error: 'Book is no longer available.' });
    return;
  }

  let offeredBook: StoredBook | undefined;
  if (request.offeredBookId) {
    offeredBook = db.books.find((b) => b.id === request.offeredBookId);
    if (!offeredBook || offeredBook.status !== 'available') {
      res.status(400).json({
        error: 'The book offered in exchange is no longer available.',
      });
      return;
    }
  }

  const nowIso = new Date().toISOString();
  const orderId = createId('ord');
  const borrower = db.users.find((u) => u.id === request.fromUserId);
  const pickupCoords: GeoPoint = book.pickupCoords ??
    user.coords ?? { ...DEFAULT_CAMPUS_CENTER, label: book.ownerNeighborhood };
  const dropoffCoords: GeoPoint = borrower?.coords ?? {
    lat: Number((DEFAULT_CAMPUS_CENTER.lat - 0.032).toFixed(5)),
    lng: Number((DEFAULT_CAMPUS_CENTER.lng - 0.024).toFixed(5)),
    label: request.fromNeighborhood,
  };
  const order: StoredOrder = {
    id: orderId,
    trackingCode: createTrackingCode(),
    requestId: request.id,
    bookId: book.id,
    bookTitle: book.title,
    bookAuthor: book.author,
    offeredBookId: offeredBook?.id,
    offeredBookTitle: request.offeredBookTitle,
    type: request.type,
    lenderId: user.id,
    lenderName: user.name,
    borrowerId: request.fromUserId,
    borrowerName: request.fromUserName,
    deliveryMethod: request.deliveryMethod,
    deliveryAddress: request.deliveryAddress,
    recipientPhone: request.recipientPhone,
    distanceKm: request.distanceKm ?? calcDistanceKm(pickupCoords, dropoffCoords),
    deliveryFeeInr:
      request.deliveryFeeInr ??
      calcDeliveryFeeInr(
        request.distanceKm ?? calcDistanceKm(pickupCoords, dropoffCoords),
        request.deliveryMethod
      ),
    pickupCoords,
    dropoffCoords,
    courierCoords: pickupCoords,
    routeProgress: 10,
    lastLocationUpdate: nowIso,
    handoverOtp: createOtp(),
    returnOtp: createOtp(),
    handoverVerified: false,
    stage: 'packed',
    dispatchDate: nowIso,
    estimatedDelivery: addDaysIso(nowIso, 2),
    dueDate: addDaysIso(nowIso, request.returnDays + 2),
    extensionsUsed: 0,
    history: [
      {
        stage: 'packed',
        label: DELIVERY_STAGE_LABELS.packed,
        timestamp: nowIso,
        note: `Accepted via ${DELIVERY_METHOD_LABELS[request.deliveryMethod].toLowerCase()}. Return window: ${request.returnDays} days after delivery.`,
      },
    ],
  };

  request.status = 'accepted';
  request.linkedOrderId = orderId;
  book.status = 'on_loan';
  book.timesCirculated += 1;
  if (offeredBook) {
    offeredBook.status = 'on_loan';
    offeredBook.timesCirculated += 1;
  }
  declineCompetingRequests([book.id, offeredBook?.id], request.id);
  db.orders.unshift(order);
  if (borrower) {
    pushNotification({
      recipientId: borrower.id,
      recipientEmail: borrower.email,
      audience: 'student',
      type: 'request_accepted',
      title: `Request approved: ${book.title}`,
      body: `${user.name} approved your ${request.type} request (${order.trackingCode}). Handover OTP: ${order.handoverOtp}.`,
      emailSubject: `[${db.settings.collegeName}] Request approved — ${book.title}`,
    });
  }
  saveDb(db);
  res.json({ ...buildUserScopedPayload(user), orderId });
});

app.post('/api/requests/:id/cancel', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const request = db.requests.find((r) => r.id === req.params.id);
  if (!request) {
    res.status(404).json({ error: 'Request not found.' });
    return;
  }
  if (request.fromUserId !== user.id) {
    res.status(403).json({ error: 'Only the requester can cancel this request.' });
    return;
  }
  if (request.status !== 'pending') {
    res.status(400).json({ error: 'Only pending requests can be cancelled.' });
    return;
  }
  request.status = 'cancelled';
  saveDb(db);
  res.json(buildUserScopedPayload(user));
});

// Order lifecycle helpers
const ORDER_STAGE_PROGRESS: Record<DeliveryStage, number> = {
  packed: 12,
  outbound_transit: 58,
  delivered: 100,
  return_scheduled: 100,
  return_transit: 45,
  returned: 0,
  cancelled: 0,
};

function declineCompetingRequests(
  bookIds: (string | undefined)[],
  acceptedRequestId: string
) {
  const claimed = new Set(bookIds.filter((id): id is string => Boolean(id)));
  if (claimed.size === 0) return;
  for (const r of db.requests) {
    if (r.id === acceptedRequestId || r.status !== 'pending') continue;
    if (claimed.has(r.bookId) || (r.offeredBookId && claimed.has(r.offeredBookId))) {
      r.status = 'declined';
      const requester = db.users.find((u) => u.id === r.fromUserId);
      if (requester) {
        pushNotification({
          recipientId: requester.id,
          recipientEmail: requester.email,
          audience: 'student',
          type: 'request_declined',
          title: `Book no longer available: ${r.bookTitle}`,
          body: `Another request for "${r.bookTitle}" was accepted first, so your pending request was automatically closed.`,
          emailSubject: `[${db.settings.collegeName}] Request closed — ${r.bookTitle}`,
        });
      }
    }
  }
}

function releaseOrderBooks(order: StoredOrder, condition?: BookCondition) {
  const primary = db.books.find((b) => b.id === order.bookId);
  if (primary && primary.status === 'on_loan') {
    primary.status = 'available';
    if (condition) primary.condition = condition;
  }
  if (order.offeredBookId) {
    const offered = db.books.find((b) => b.id === order.offeredBookId);
    if (offered && offered.status === 'on_loan') {
      offered.status = 'available';
    }
  }
}

function recordLateFineIfApplicable(order: StoredOrder, nowIso: string): {
  lateDays: number;
  fineAmountInr: number;
  fineRate: number;
} {
  const fineRate = db.settings.fineRatePerDay ?? 10;
  const lateDays = calculateLateDays(order.dueDate, nowIso);
  if (lateDays <= 0 || fineRate <= 0) {
    return { lateDays, fineAmountInr: 0, fineRate };
  }
  const amountInr = lateDays * fineRate;
  const existingFine = db.fines.find((f) => f.orderId === order.id);
  if (existingFine) {
    existingFine.lateDays = lateDays;
    existingFine.ratePerDay = fineRate;
    if (existingFine.paymentStatus === 'pending') {
      existingFine.amountInr = amountInr;
    }
  } else {
    db.fines.unshift({
      id: createId('fine'),
      orderId: order.id,
      trackingCode: order.trackingCode,
      bookTitle: order.bookTitle,
      studentId: order.borrowerId,
      studentName: order.borrowerName,
      dueDate: order.dueDate,
      lateDays,
      ratePerDay: fineRate,
      amountInr,
      paymentStatus: 'pending',
      createdAt: nowIso,
    });
  }
  const borrower = db.users.find((u) => u.id === order.borrowerId);
  if (borrower) {
    pushNotification({
      recipientId: borrower.id,
      recipientEmail: borrower.email,
      audience: 'student',
      type: 'late_fine',
      title: `Late return fine: ₹${amountInr}`,
      body: `"${order.bookTitle}" was returned ${lateDays} day(s) late. Fine amount: ₹${amountInr} (₹${fineRate}/day).`,
      emailSubject: `[${db.settings.collegeName}] Late return fine ₹${amountInr} — ${order.bookTitle}`,
    });
  }
  notifyAdmins(
    'admin_late_return',
    `Late return recorded: ₹${amountInr}`,
    `${order.borrowerName} returned "${order.bookTitle}" ${lateDays} day(s) late.`,
    `[Admin Alert] Late fine ₹${amountInr} — ${order.trackingCode}`
  );
  return { lateDays, fineAmountInr: amountInr, fineRate };
}

// Deliveries & returns
function findOrderForParticipant(orderId: string, userId: string): StoredOrder | 'not_found' | 'forbidden' {
  const order = db.orders.find((o) => o.id === orderId);
  if (!order) return 'not_found';
  if (order.lenderId !== userId && order.borrowerId !== userId) return 'forbidden';
  return order;
}

app.post('/api/orders/:id/advance', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const order =
    isOwnerAdmin(user)
      ? db.orders.find((o) => o.id === req.params.id) ?? 'not_found'
      : findOrderForParticipant(req.params.id, user.id);
  if (order === 'not_found') {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  if (order === 'forbidden') {
    res.status(403).json({ error: 'Access denied for this delivery.' });
    return;
  }
  const nextStage = req.body?.nextStage as DeliveryStage;
  if (!VALID_STAGES.includes(nextStage)) {
    res.status(400).json({ error: 'Invalid delivery stage.' });
    return;
  }
  if (!isOwnerAdmin(user) && (order.stage === 'returned' || order.stage === 'cancelled')) {
    res.status(400).json({ error: 'This delivery is already closed.' });
    return;
  }
  const ALLOWED_NEXT: Record<DeliveryStage, DeliveryStage[]> = {
    packed: ['outbound_transit', 'cancelled'],
    outbound_transit: ['delivered', 'cancelled'],
    delivered: ['return_scheduled', 'return_transit', 'returned'],
    return_scheduled: ['return_transit', 'returned'],
    return_transit: ['returned'],
    returned: [],
    cancelled: [],
  };
  if (!isOwnerAdmin(user) && !ALLOWED_NEXT[order.stage].includes(nextStage)) {
    res.status(400).json({
      error: `Cannot move delivery directly from ${DELIVERY_STAGE_LABELS[order.stage]} to ${DELIVERY_STAGE_LABELS[nextStage]}.`,
    });
    return;
  }
  const note = strField(req.body?.note, 240) || DELIVERY_STAGE_LABELS[nextStage];
  if (nextStage === 'delivered') {
    const rawOtp = strField(req.body?.otp, 10).trim();
    if (rawOtp) {
      if (!order.handoverOtp || rawOtp !== order.handoverOtp) {
        res.status(400).json({ error: 'Handover OTP does not match. Please double-check the 4-digit code.' });
        return;
      }
      order.handoverVerified = true;
    }
  }
  const previousStage = order.stage;
  const nowIso = new Date().toISOString();
  order.stage = nextStage;
  order.routeProgress = ORDER_STAGE_PROGRESS[nextStage];
  order.courierCoords = lerpCoords(
    order.pickupCoords ?? DEFAULT_CAMPUS_CENTER,
    order.dropoffCoords ?? DEFAULT_CAMPUS_CENTER,
    order.routeProgress
  );
  order.lastLocationUpdate = nowIso;
  if (nextStage === 'delivered' && !order.deliveredDate) {
    const borrowDays = db.settings.defaultBorrowDays || 15;
    order.deliveredDate = nowIso;
    order.dueDate = addDaysIso(nowIso, borrowDays);
    const borrower = db.users.find((u) => u.id === order.borrowerId);
    if (borrower) {
      pushNotification({
        recipientId: borrower.id,
        recipientEmail: borrower.email,
        audience: 'student',
        type: 'order_delivered',
        title: `Delivered: ${order.bookTitle}`,
        body: `Delivered! Your ${borrowDays}-day borrowing window runs until ${new Date(order.dueDate).toLocaleDateString()}.${db.settings.fineRatePerDay > 0 ? ` Late fine: ₹${db.settings.fineRatePerDay}/day.` : ''}`,
        emailSubject: `[${db.settings.collegeName}] Delivered & Return Due Date — ${order.bookTitle}`,
      });
    }
  } else if (nextStage === 'cancelled' && previousStage !== 'cancelled') {
    order.cancelledReason = note;
    releaseOrderBooks(order);
  } else if (nextStage === 'returned' && previousStage !== 'returned') {
    order.returnedDate = nowIso;
    releaseOrderBooks(order);
    recordLateFineIfApplicable(order, nowIso);
  }
  order.history.push({
    stage: nextStage,
    label: DELIVERY_STAGE_LABELS[nextStage],
    timestamp: nowIso,
    note:
      nextStage === 'delivered' && order.handoverVerified
        ? `${note} (OTP verified · Due ${db.settings.defaultBorrowDays || 15}d from delivery)`
        : note,
  });
  saveDb(db);
  res.json(buildUserScopedPayload(user));
});

app.post('/api/orders/:id/location', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const order = findOrderForParticipant(req.params.id, user.id);
  if (order === 'not_found') {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  if (order === 'forbidden') {
    res.status(403).json({ error: 'Access denied for this delivery.' });
    return;
  }
  const nowIso = new Date().toISOString();
  const rawLat = req.body?.lat;
  const rawLng = req.body?.lng;
  const rawProgress = Number(req.body?.progress);
  const label = strField(req.body?.label, 80);

  if (typeof rawLat !== 'undefined' && typeof rawLng !== 'undefined') {
    const parsed = sanitizeCoords({ lat: rawLat, lng: rawLng, label });
    if (!parsed) {
      res.status(400).json({ error: 'Invalid GPS coordinates.' });
      return;
    }
    order.courierCoords = parsed;
    if (Number.isFinite(rawProgress)) {
      order.routeProgress = Math.min(100, Math.max(0, Math.round(rawProgress)));
    }
  } else if (Number.isFinite(rawProgress)) {
    order.routeProgress = Math.min(100, Math.max(0, Math.round(rawProgress)));
    order.courierCoords = {
      ...lerpCoords(
        order.pickupCoords ?? DEFAULT_CAMPUS_CENTER,
        order.dropoffCoords ?? DEFAULT_CAMPUS_CENTER,
        order.routeProgress
      ),
      label: label || undefined,
    };
  } else {
    res.status(400).json({ error: 'Provide route progress or GPS coordinates.' });
    return;
  }

  order.lastLocationUpdate = nowIso;
  saveDb(db);
  res.json(buildUserScopedPayload(user));
});

app.post('/api/orders/:id/schedule-return', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const order = findOrderForParticipant(req.params.id, user.id);
  if (order === 'not_found') {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  if (order === 'forbidden') {
    res.status(403).json({ error: 'Access denied for this delivery.' });
    return;
  }
  if (order.stage !== 'delivered' && order.stage !== 'return_scheduled') {
    res.status(400).json({ error: 'Return pickup can only be scheduled after delivery.' });
    return;
  }
  const returnMethod: DeliveryMethod = VALID_METHODS.includes(req.body?.returnMethod)
    ? req.body.returnMethod
    : order.deliveryMethod;
  const returnPickupDate = strField(req.body?.returnPickupDate, 40);
  const note = strField(req.body?.note, 240) || 'Return pickup scheduled.';
  if (!returnPickupDate) {
    res.status(400).json({ error: 'Pickup date is required.' });
    return;
  }

  const nowIso = new Date().toISOString();
  order.stage = 'return_scheduled';
  order.returnMethod = returnMethod;
  order.returnPickupDate = returnPickupDate;
  order.returnNotes = note;
  order.history.push({
    stage: 'return_scheduled',
    label: DELIVERY_STAGE_LABELS.return_scheduled,
    timestamp: nowIso,
    note: `${DELIVERY_METHOD_LABELS[returnMethod]} scheduled. ${note}`,
  });
  saveDb(db);
  res.json(buildUserScopedPayload(user));
});

app.post('/api/orders/:id/verify-return', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const order = findOrderForParticipant(req.params.id, user.id);
  if (order === 'not_found') {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  if (order === 'forbidden') {
    res.status(403).json({ error: 'Access denied for this delivery.' });
    return;
  }
  if (order.stage === 'returned' || order.stage === 'cancelled') {
    res.status(400).json({ error: 'This delivery has already been closed.' });
    return;
  }
  if (
    order.stage !== 'delivered' &&
    order.stage !== 'return_scheduled' &&
    order.stage !== 'return_transit'
  ) {
    res.status(400).json({ error: 'Return can only be verified after delivery.' });
    return;
  }
  const condition: BookCondition = VALID_CONDITIONS.includes(req.body?.condition)
    ? req.body.condition
    : 'Very Good';
  const note = strField(req.body?.note, 240) || 'Verified and relisted.';
  const rawOtp = strField(req.body?.otp, 10).trim();
  if (rawOtp) {
    if (!order.returnOtp || rawOtp !== order.returnOtp) {
      res.status(400).json({ error: 'Return OTP does not match. Check the 4-digit return code.' });
      return;
    }
  }

  let peerRating: number | undefined;
  if (typeof req.body?.rating !== 'undefined' && req.body?.rating !== null) {
    const parsedRating = Number(req.body.rating);
    if (!Number.isInteger(parsedRating) || parsedRating < 1 || parsedRating > 5) {
      res.status(400).json({ error: 'Rating must be an integer between 1 and 5.' });
      return;
    }
    peerRating = parsedRating;
  }
  const peerReview = strField(req.body?.review, 240) || undefined;
  const nowIso = new Date().toISOString();

  order.stage = 'returned';
  order.returnCondition = condition;
  order.returnNotes = note;
  order.returnedDate = nowIso;
  if (peerRating) order.peerRating = peerRating;
  if (peerReview) order.peerReview = peerReview;

  order.history.push({
    stage: 'returned',
    label: DELIVERY_STAGE_LABELS.returned,
    timestamp: nowIso,
    note: `Verified in ${condition} condition.${rawOtp ? ' Return OTP verified.' : ''}${peerRating ? ` Rated ${peerRating}/5.` : ''} ${note}`,
  });

  // Update counterparty reliability & return stats
  const counterpartyId =
    user.id === order.borrowerId ? order.lenderId : order.borrowerId;
  const counterparty = db.users.find((u) => u.id === counterpartyId);
  if (counterparty) {
    counterparty.completedReturns = (counterparty.completedReturns ?? 0) + 1;
    const dueMs = new Date(order.dueDate).getTime();
    if (!Number.isNaN(dueMs) && Date.now() <= dueMs) {
      counterparty.onTimeReturns = (counterparty.onTimeReturns ?? 0) + 1;
    }
    if (peerRating) {
      counterparty.ratingSum = (counterparty.ratingSum ?? 0) + peerRating;
      counterparty.ratingCount = (counterparty.ratingCount ?? 0) + 1;
    }
  }

  releaseOrderBooks(order, condition);
  order.routeProgress = 0;
  order.courierCoords = order.pickupCoords ?? DEFAULT_CAMPUS_CENTER;
  order.lastLocationUpdate = nowIso;

  // Compute automated late return fine (skips ₹0 when fine rate is disabled)
  const { lateDays, fineAmountInr } = recordLateFineIfApplicable(order, nowIso);
  const borrower = db.users.find((u) => u.id === order.borrowerId);
  if (borrower) {
    pushNotification({
      recipientId: borrower.id,
      recipientEmail: borrower.email,
      audience: 'student',
      type: 'return_verified',
      title: `Return verified: ${order.bookTitle}`,
      body: `Return confirmed in ${condition} condition.${fineAmountInr > 0 ? ` Late fine: ₹${fineAmountInr}.` : lateDays > 0 ? ` Returned ${lateDays} day(s) late.` : ' Returned on time!'}`,
      emailSubject: `[${db.settings.collegeName}] Return verified — ${order.bookTitle}`,
    });
  }

  saveDb(db);
  res.json(buildUserScopedPayload(user));
});

app.post('/api/orders/:id/extend', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const order = findOrderForParticipant(req.params.id, user.id);
  if (order === 'not_found') {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  if (order === 'forbidden') {
    res.status(403).json({ error: 'Access denied for this delivery.' });
    return;
  }
  if (order.stage !== 'delivered' && order.stage !== 'return_scheduled') {
    res.status(400).json({ error: 'Due date can only be extended while the book is with the borrower.' });
    return;
  }
  if (order.extensionsUsed >= 2) {
    res.status(400).json({ error: 'Maximum extensions already used.' });
    return;
  }
  order.dueDate = addDaysIso(order.dueDate, 7);
  order.extensionsUsed += 1;
  order.history.push({
    stage: order.stage,
    label: 'Return extended',
    timestamp: new Date().toISOString(),
    note: 'Due date extended by 7 days.',
  });
  saveDb(db);
  res.json(buildUserScopedPayload(user));
});

// Student Connections
app.post('/api/connections/request', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const targetUserId = strField(req.body?.targetUserId, 80);
  const note = strField(req.body?.note, 240);

  if (targetUserId === user.id) {
    res.status(400).json({ error: 'Cannot connect with yourself.' });
    return;
  }
  const target = db.users.find((u) => u.id === targetUserId);
  if (!target) {
    res.status(404).json({ error: 'Student not found.' });
    return;
  }

  const existing = db.connections.find(
    (c) =>
      (c.fromUserId === user.id && c.toUserId === targetUserId) ||
      (c.fromUserId === targetUserId && c.toUserId === user.id)
  );
  if (existing && existing.status !== 'declined') {
    res.json(buildUserScopedPayload(user));
    return;
  }

  const newConn: StoredConnection = {
    id: createId('conn'),
    fromUserId: user.id,
    toUserId: targetUserId,
    status: target.isCommunityProfile ? 'accepted' : 'pending',
    note: note || `Hi ${target.name}, I would love to connect and swap study books.`,
    createdAt: new Date().toISOString(),
  };

  if (existing) {
    const idx = db.connections.indexOf(existing);
    if (idx !== -1) db.connections.splice(idx, 1);
  }
  db.connections.unshift(newConn);
  saveDb(db);
  res.status(201).json(buildUserScopedPayload(user));
});

app.post('/api/connections/:id/respond', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const conn = db.connections.find((c) => c.id === req.params.id);
  if (!conn) {
    res.status(404).json({ error: 'Connection request not found.' });
    return;
  }
  if (conn.toUserId !== user.id) {
    res.status(403).json({ error: 'Only the recipient can respond.' });
    return;
  }
  conn.status = req.body?.decision === 'accept' ? 'accepted' : 'declined';
  saveDb(db);
  res.json(buildUserScopedPayload(user));
});

// Direct Messages between students
app.post('/api/messages', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const toUserId = strField(req.body?.toUserId, 80);
  const body = strField(req.body?.body, 800);
  const bookId = strField(req.body?.bookId, 80) || undefined;

  if (!body) {
    res.status(400).json({ error: 'Message cannot be empty.' });
    return;
  }
  if (toUserId === user.id) {
    res.status(400).json({ error: 'Cannot message yourself.' });
    return;
  }
  const target = db.users.find((u) => u.id === toUserId);
  if (!target) {
    res.status(404).json({ error: 'Recipient not found.' });
    return;
  }

  // Ensure connection exists before direct messaging
  let conn = db.connections.find(
    (c) =>
      (c.fromUserId === user.id && c.toUserId === toUserId) ||
      (c.fromUserId === toUserId && c.toUserId === user.id)
  );
  if (!conn && target.isCommunityProfile) {
    conn = {
      id: createId('conn'),
      fromUserId: user.id,
      toUserId,
      status: 'accepted',
      note: 'Connected via book listing.',
      createdAt: new Date().toISOString(),
    };
    db.connections.unshift(conn);
  }
  if (!conn || conn.status !== 'accepted') {
    res.status(403).json({ error: 'Connect with this student before messaging.' });
    return;
  }

  const book = bookId ? db.books.find((b) => b.id === bookId) : undefined;
  const msg: StoredMessage = {
    id: createId('msg'),
    fromUserId: user.id,
    toUserId,
    body,
    bookId: book?.id,
    bookTitle: book?.title,
    createdAt: new Date().toISOString(),
  };

  db.messages.push(msg);
  saveDb(db);
  res.status(201).json(buildUserScopedPayload(user));
});

// Fines & Notifications
app.post('/api/fines/:id/mark-paid', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const fine = db.fines.find((f) => f.id === req.params.id);
  if (!fine) {
    res.status(404).json({ error: 'Fine record not found.' });
    return;
  }
  if (fine.studentId !== user.id && !isOwnerAdmin(user)) {
    res.status(403).json({ error: 'Access denied for this fine.' });
    return;
  }
  if (fine.paymentStatus === 'verified' || fine.paymentStatus === 'waived') {
    res.status(400).json({ error: 'This fine is already settled.' });
    return;
  }
  const paymentRef = strField(req.body?.paymentRef, 80);
  if (!paymentRef || paymentRef.length < 4) {
    res.status(400).json({ error: 'Please enter a valid UPI/receipt payment reference.' });
    return;
  }
  fine.paymentStatus = 'marked_paid';
  fine.paymentRef = paymentRef;
  notifyAdmins(
    'fine_payment_submitted',
    `Fine payment submitted: ₹${fine.amountInr}`,
    `${user.name} submitted payment ref "${paymentRef}" for ${fine.bookTitle} (${fine.trackingCode}).`,
    `[Admin Alert] Fine payment pending verification — ${fine.trackingCode}`
  );
  saveDb(db);
  res.json(buildUserScopedPayload(user));
});

app.post('/api/notifications/read-all', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  for (const n of db.notifications) {
    if (n.recipientId === user.id || (isOwnerAdmin(user) && n.audience === 'admin')) {
      n.read = true;
    }
  }
  saveDb(db);
  res.json(buildUserScopedPayload(user));
});

// Admin Module Routes
app.post('/api/admin/books/:id/approval', requireAdmin, (req: AuthedRequest, res) => {
  const admin = req.user!;
  const book = db.books.find((b) => b.id === req.params.id);
  if (!book) {
    res.status(404).json({ error: 'Book not found.' });
    return;
  }
  const status = req.body?.approvalStatus ?? req.body?.status;
  if (status !== 'approved' && status !== 'rejected' && status !== 'pending') {
    res.status(400).json({ error: 'Invalid approval status.' });
    return;
  }
  book.approvalStatus = status;
  book.rejectionReason =
    status === 'rejected'
      ? strField(req.body?.rejectionReason ?? req.body?.reason, 220) || 'Listing did not meet campus guidelines.'
      : undefined;
  const owner = db.users.find((u) => u.id === book.ownerId);
  if (owner) {
    pushNotification({
      recipientId: owner.id,
      recipientEmail: owner.email,
      audience: 'student',
      type: `book_${status}`,
      title: `Book ${status}: ${book.title}`,
      body:
        status === 'approved'
          ? `Your listing "${book.title}" was approved and is now visible to all students.`
          : status === 'rejected'
          ? `Your listing "${book.title}" was rejected: ${book.rejectionReason}`
          : `Your listing "${book.title}" was moved back to pending review.`,
      emailSubject: `[${db.settings.collegeName}] Listing ${status} — ${book.title}`,
    });
  }
  saveDb(db);
  res.json(buildUserScopedPayload(admin));
});

app.delete('/api/admin/books/:id', requireAdmin, (req: AuthedRequest, res) => {
  const admin = req.user!;
  const idx = db.books.findIndex((b) => b.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Book not found.' });
    return;
  }
  db.books.splice(idx, 1);
  saveDb(db);
  res.json(buildUserScopedPayload(admin));
});

app.patch('/api/admin/students/:id/status', requireAdmin, (req: AuthedRequest, res) => {
  const admin = req.user!;
  const student = db.users.find((u) => u.id === req.params.id && !isOwnerAdmin(u));
  if (!student) {
    res.status(404).json({ error: 'Student not found.' });
    return;
  }
  student.suspended = Boolean(req.body?.suspended);
  if (student.suspended) {
    for (const [token, sess] of sessions.entries()) {
      if (sess.userId === student.id) sessions.delete(token);
    }
  }
  saveDb(db);
  res.json(buildUserScopedPayload(admin));
});

app.post('/api/admin/categories', requireAdmin, (req: AuthedRequest, res) => {
  const admin = req.user!;
  const name = strField(req.body?.name, 80);
  const group: BookCategory = req.body?.group === 'non_academic' ? 'non_academic' : 'academic';
  const description = strField(req.body?.description, 200);
  if (!name) {
    res.status(400).json({ error: 'Category name is required.' });
    return;
  }
  if (db.categories.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
    res.status(409).json({ error: 'A category with this name already exists.' });
    return;
  }
  db.categories.push({ id: createId('cat'), name, group, description });
  saveDb(db);
  res.status(201).json(buildUserScopedPayload(admin));
});

app.patch('/api/admin/categories/:id', requireAdmin, (req: AuthedRequest, res) => {
  const admin = req.user!;
  const cat = db.categories.find((c) => c.id === req.params.id);
  if (!cat) {
    res.status(404).json({ error: 'Category not found.' });
    return;
  }
  const oldName = cat.name;
  const name = strField(req.body?.name, 80);
  if (name) {
    cat.name = name;
    for (const b of db.books) {
      if (b.genre === oldName) b.genre = name;
    }
  }
  if (req.body?.group === 'academic' || req.body?.group === 'non_academic') {
    cat.group = req.body.group;
  }
  if (typeof req.body?.description === 'string') {
    cat.description = strField(req.body.description, 200);
  }
  saveDb(db);
  res.json(buildUserScopedPayload(admin));
});

app.delete('/api/admin/categories/:id', requireAdmin, (req: AuthedRequest, res) => {
  const admin = req.user!;
  const idx = db.categories.findIndex((c) => c.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Category not found.' });
    return;
  }
  db.categories.splice(idx, 1);
  saveDb(db);
  res.json(buildUserScopedPayload(admin));
});

app.patch('/api/admin/orders/:id', requireAdmin, (req: AuthedRequest, res) => {
  const admin = req.user!;
  const order = db.orders.find((o) => o.id === req.params.id);
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  const nowIso = new Date().toISOString();
  const prevPartner = order.deliveryPartner;
  const partnerProvided = typeof req.body?.deliveryPartner === 'string';
  if (partnerProvided) {
    order.deliveryPartner = strField(req.body.deliveryPartner, 80) || undefined;
  }
  const nextStage = req.body?.nextStage as DeliveryStage | undefined;
  const note = strField(req.body?.note, 220);
  const stageChanged = Boolean(nextStage && VALID_STAGES.includes(nextStage) && nextStage !== order.stage);
  const partnerChanged = partnerProvided && order.deliveryPartner !== prevPartner;

  if (nextStage && VALID_STAGES.includes(nextStage)) {
    const previousStage = order.stage;
    order.stage = nextStage;
    order.routeProgress = ORDER_STAGE_PROGRESS[nextStage];
    order.courierCoords = lerpCoords(
      order.pickupCoords ?? DEFAULT_CAMPUS_CENTER,
      order.dropoffCoords ?? DEFAULT_CAMPUS_CENTER,
      order.routeProgress
    );
    order.lastLocationUpdate = nowIso;
    if (nextStage === 'delivered' && !order.deliveredDate) {
      const borrowDays = db.settings.defaultBorrowDays || 15;
      order.deliveredDate = nowIso;
      order.dueDate = addDaysIso(nowIso, borrowDays);
      const borrower = db.users.find((u) => u.id === order.borrowerId);
      if (borrower) {
        pushNotification({
          recipientId: borrower.id,
          recipientEmail: borrower.email,
          audience: 'student',
          type: 'order_delivered',
          title: `Delivered: ${order.bookTitle}`,
          body: `Admin confirmed delivery. Return due in ${borrowDays} days (${new Date(order.dueDate).toLocaleDateString()}).`,
          emailSubject: `[${db.settings.collegeName}] Order delivered — ${order.bookTitle}`,
        });
      }
    } else if (nextStage === 'cancelled' && previousStage !== 'cancelled') {
      order.cancelledReason = note || 'Cancelled by administrator.';
      releaseOrderBooks(order);
    } else if (nextStage === 'returned' && previousStage !== 'returned') {
      order.returnedDate = nowIso;
      releaseOrderBooks(order);
      recordLateFineIfApplicable(order, nowIso);
    }
    order.history.push({
      stage: nextStage,
      label: DELIVERY_STAGE_LABELS[nextStage],
      timestamp: nowIso,
      note: note || `Updated by Admin${order.deliveryPartner ? ` (Volunteer: ${order.deliveryPartner})` : ''}.`,
    });
  } else if (note || partnerChanged) {
    order.lastLocationUpdate = nowIso;
    order.history.push({
      stage: order.stage,
      label: 'Admin dispatch note',
      timestamp: nowIso,
      note:
        note ||
        (order.deliveryPartner
          ? `Assigned campus volunteer: ${order.deliveryPartner}.`
          : 'Cleared assigned campus volunteer.'),
    });
  }
  saveDb(db);
  res.json(buildUserScopedPayload(admin));
});

app.patch('/api/admin/fines/:id/status', requireAdmin, (req: AuthedRequest, res) => {
  const admin = req.user!;
  const fine = db.fines.find((f) => f.id === req.params.id);
  if (!fine) {
    res.status(404).json({ error: 'Fine not found.' });
    return;
  }
  const nextStatus = req.body?.paymentStatus;
  if (
    nextStatus !== 'verified' &&
    nextStatus !== 'waived' &&
    nextStatus !== 'pending'
  ) {
    res.status(400).json({ error: 'Invalid fine status.' });
    return;
  }
  fine.paymentStatus = nextStatus;
  if (nextStatus === 'verified' || nextStatus === 'waived') {
    fine.verifiedAt = new Date().toISOString();
  }
  const student = db.users.find((u) => u.id === fine.studentId);
  if (student) {
    pushNotification({
      recipientId: student.id,
      recipientEmail: student.email,
      audience: 'student',
      type: `fine_${nextStatus}`,
      title: `Fine ${nextStatus}: ₹${fine.amountInr}`,
      body: `Your late fine for "${fine.bookTitle}" (${fine.trackingCode}) is now marked as ${nextStatus}.`,
      emailSubject: `[${db.settings.collegeName}] Fine ${nextStatus} — ${fine.trackingCode}`,
    });
  }
  saveDb(db);
  res.json(buildUserScopedPayload(admin));
});

app.patch('/api/admin/settings', requireAdmin, (req: AuthedRequest, res) => {
  const admin = req.user!;
  const collegeName = strField(req.body?.collegeName, 120);
  const allowedEmailDomain = strField(req.body?.allowedEmailDomain, 100)
    .toLowerCase()
    .replace(/^@/, '');
  if (collegeName) db.settings.collegeName = collegeName;
  if (allowedEmailDomain && allowedEmailDomain.includes('.')) {
    db.settings.allowedEmailDomain = allowedEmailDomain;
  }
  if (typeof req.body?.enforceEmailDomain === 'boolean') {
    db.settings.enforceEmailDomain = req.body.enforceEmailDomain;
  }
  // Mandatory rule: student book listings always require admin approval before going live.
  db.settings.requireBookApproval = true;
  if (typeof req.body?.defaultBorrowDays !== 'undefined') {
    const days = Math.min(90, Math.max(1, Math.round(Number(req.body.defaultBorrowDays) || 15)));
    db.settings.defaultBorrowDays = days;
  }
  if (typeof req.body?.fineRatePerDay !== 'undefined') {
    const parsedRate = Number(req.body.fineRatePerDay);
    const rate = Number.isFinite(parsedRate)
      ? Math.min(500, Math.max(0, Math.round(parsedRate)))
      : 10;
    db.settings.fineRatePerDay = rate;
  }
  saveDb(db);
  res.json(buildUserScopedPayload(admin));
});

app.post('/api/admin/reminders/run', requireAdmin, (req: AuthedRequest, res) => {
  const admin = req.user!;
  const generatedCount = runReminderAndFineScan();
  saveDb(db);
  res.json({ generatedCount, ...buildUserScopedPayload(admin) });
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  const PORT = Number(process.env.PORT) || 3000;

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const initialReminders = runReminderAndFineScan();
  if (initialReminders > 0) saveDb(db);

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FolioLoop running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start FolioLoop server:', err);
  process.exit(1);
});
