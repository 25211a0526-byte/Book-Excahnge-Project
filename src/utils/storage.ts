import {
  BookBinding,
  BookCategory,
  BookCondition,
  ClothTheme,
  DeliveryMethod,
  DeliveryStage,
  GeoPoint,
  StudyStage,
} from '../types';

export const STUDY_STAGE_OPTIONS: {
  id: StudyStage;
  label: string;
  shortLabel: string;
}[] = [
  {
    id: 'school_16_18',
    label: 'High School / Inter (Age 16–18)',
    shortLabel: '16–18 · School / Inter',
  },
  {
    id: 'undergrad_19_21',
    label: 'Undergraduate (Age 19–21)',
    shortLabel: '19–21 · Undergrad',
  },
  {
    id: 'postgrad_22_25',
    label: 'Postgrad / Exam Prep (Age 22–25)',
    shortLabel: '22–25 · Postgrad / Prep',
  },
];

export const STUDY_STAGE_LABELS: Record<StudyStage, string> = {
  school_16_18: '16–18 · School / Inter',
  undergrad_19_21: '19–21 · Undergrad',
  postgrad_22_25: '22–25 · Postgrad / Prep',
};

export const SAFE_CAMPUS_SPOTS: string[] = [
  'Central Library Gate',
  'Main Campus Reception',
  'Hostel Security Desk',
  'Nearest Metro Station Exit',
];

export const DELIVERY_RATE_INR_PER_10KM = 5;
export const DEFAULT_BORROW_DAYS = 15;
export const DEFAULT_FINE_RATE_INR = 10;

export function calculateDeliveryFeeInr(
  distanceKm: number,
  method: DeliveryMethod
): number {
  if (method === 'pickup') return 0;
  const safeKm = Math.max(0.5, Number.isFinite(distanceKm) ? distanceKm : 1);
  return Math.max(
    DELIVERY_RATE_INR_PER_10KM,
    Math.ceil(safeKm / 10) * DELIVERY_RATE_INR_PER_10KM
  );
}

export function formatInr(amount: number): string {
  return `₹${Math.round(amount)}`;
}

export function calculateDistanceKm(a: GeoPoint, b: GeoPoint): number {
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

export function interpolateCoords(
  from: GeoPoint,
  to: GeoPoint,
  progress0to100: number
): GeoPoint {
  const t = Math.min(1, Math.max(0, progress0to100 / 100));
  return {
    lat: Number((from.lat + (to.lat - from.lat) * t).toFixed(5)),
    lng: Number((from.lng + (to.lng - from.lng) * t).toFixed(5)),
  };
}

export const HERO_IMAGE_PATH =
  '/src/assets/images/hero_bookshelf_studio_1798353276889.jpg';

export function toDateInputValue(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    return new Date().toISOString().slice(0, 10);
  }
  return d.toISOString().slice(0, 10);
}

export function formatShortDate(iso?: string): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatMonthDay(iso?: string): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export function formatTimeShort(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function daysUntil(iso: string): number {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const target = new Date(iso);
  target.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

export function getDueStatus(
  dueDateIso: string,
  stage: DeliveryStage
): { label: string; tone: 'neutral' | 'good' | 'warn' | 'danger' } {
  if (stage === 'cancelled') {
    return { label: 'Cancelled', tone: 'neutral' };
  }
  if (stage === 'returned') {
    return { label: 'Returned', tone: 'good' };
  }
  if (stage === 'return_transit') {
    return { label: 'Return in transit', tone: 'neutral' };
  }
  if (stage === 'return_scheduled') {
    return { label: 'Return requested', tone: 'neutral' };
  }
  if (stage === 'packed' || stage === 'outbound_transit') {
    return { label: `Due 15d after delivery`, tone: 'neutral' };
  }
  const diff = daysUntil(dueDateIso);
  if (diff < 0) {
    const overdue = Math.abs(diff);
    return {
      label: `Overdue ${overdue}d · ₹${overdue * DEFAULT_FINE_RATE_INR} fine`,
      tone: 'danger',
    };
  }
  if (diff === 0) {
    return { label: 'Due today', tone: 'warn' };
  }
  if (diff <= 3) {
    return {
      label: `Due in ${diff} ${diff === 1 ? 'day' : 'days'}`,
      tone: 'warn',
    };
  }
  return { label: `Due in ${diff} days`, tone: 'good' };
}

export const DELIVERY_METHOD_LABELS: Record<DeliveryMethod, string> = {
  courier: 'Doorstep courier',
  locker: 'Campus book locker',
  pickup: 'Direct handover',
};

export const DELIVERY_STAGE_ORDER: DeliveryStage[] = [
  'packed',
  'outbound_transit',
  'delivered',
  'return_scheduled',
  'return_transit',
  'returned',
];

export const DELIVERY_STAGE_LABELS: Record<DeliveryStage, string> = {
  packed: 'Approved & packed',
  outbound_transit: 'Out for delivery',
  delivered: 'Delivered',
  return_scheduled: 'Return requested',
  return_transit: 'Return in transit',
  returned: 'Returned & verified',
  cancelled: 'Cancelled',
};

export const ACADEMIC_GENRES: string[] = [
  'Computer Science',
  'Mathematics',
  'Electronics',
  'Mechanical Engineering',
  'Civil Engineering',
  'Competitive Examination Books',
  'Other Academic Books',
  'Engineering',
  'Sciences & Lab',
  'Economics & Business',
  'Architecture & Design',
  'Medicine & Biotech',
  'Exam Prep',
  'Law & Humanities',
];

export const NON_ACADEMIC_GENRES: string[] = [
  'Novels and Literature',
  'Literary Fiction',
  'Science & Nature',
  'Essays & Memoir',
  'World History',
  'Self-Development',
  'Biography',
  'Poetry',
  'Travel & Culture',
];

export const BOOK_GENRES: string[] = [
  ...ACADEMIC_GENRES,
  ...NON_ACADEMIC_GENRES,
];

export function genresForCategory(category: BookCategory): string[] {
  return category === 'academic' ? ACADEMIC_GENRES : NON_ACADEMIC_GENRES;
}

export const STUDY_SEMESTERS: string[] = [
  'Year 1 · Sem 1–2',
  'Year 2 · Sem 3',
  'Year 2 · Sem 4',
  'Year 3 · Sem 5',
  'Year 3 · Sem 6',
  'Year 4 · Sem 7–8',
  'Postgrad',
  'Competitive Prep',
];

export const DEPARTMENTS: string[] = [
  'Computer Science',
  'Electronics & Communication',
  'Mechanical Engineering',
  'Civil Engineering',
  'Electrical & Electronics',
  'Mathematics & Data',
  'Architecture & Design',
  'Biotechnology & Sciences',
  'Economics & Business',
  'Literature & Humanities',
];

export const BOOK_CONDITIONS: BookCondition[] = [
  'New',
  'Good',
  'Average',
  'Used',
  'Like New',
  'Very Good',
  'Fair',
];

export const BOOK_BINDINGS: BookBinding[] = [
  'Hardcover',
  'Paperback',
  'Collector Edition',
];

export const CLOTH_THEMES: { id: ClothTheme; label: string; swatch: string }[] = [
  { id: 'forest', label: 'Forest Linen', swatch: '#224739' },
  { id: 'slate', label: 'Slate Blue', swatch: '#47657A' },
  { id: 'cobalt', label: 'Deep Indigo', swatch: '#2B3A55' },
  { id: 'plum', label: 'Oxblood Plum', swatch: '#4A2E38' },
  { id: 'graphite', label: 'Charcoal Cloth', swatch: '#34383B' },
  { id: 'stone', label: 'Ash Linen', swatch: '#706E67' },
];
