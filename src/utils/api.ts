import {
  BookApprovalStatus,
  BookCategory,
  BookCondition,
  BootstrapPayload,
  FinePaymentStatus,
  GeoPoint,
  PlatformSettings,
  StudyStage,
} from '../types';

// Keep auth token strictly in JS memory (never in localStorage or sessionStorage)
let sessionToken: string | null = null;

export function setAuthToken(token: string | null): void {
  sessionToken = token;
}

export function getAuthToken(): string | null {
  return sessionToken;
}

async function requestJson<T>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (sessionToken) {
    headers.Authorization = `Bearer ${sessionToken}`;
  }

  const res = await fetch(url, {
    ...options,
    headers,
  });

  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(data.error || 'Request failed. Please try again.');
  }
  return data;
}

export const api = {
  bootstrap: () => requestJson<BootstrapPayload>('/api/bootstrap'),

  register: (payload: {
    name: string;
    rollNumber?: string;
    email: string;
    password: string;
    department: string;
    year: string;
    studyStage: StudyStage;
    neighborhood: string;
    city: string;
  }) =>
    requestJson<
      BootstrapPayload & { token: string; verificationOtpPreview?: string }
    >('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  setupAdmin: (payload: { name: string; email: string; password: string }) =>
    requestJson<BootstrapPayload & { token: string }>('/api/auth/setup-admin', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  verifyEmail: (otp: string) =>
    requestJson<BootstrapPayload>('/api/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify({ otp }),
    }),

  resendVerificationOtp: () =>
    requestJson<BootstrapPayload & { verificationOtpPreview?: string }>(
      '/api/auth/resend-otp',
      { method: 'POST' }
    ),

  login: (payload: { email: string; password: string; requireRole?: 'admin' }) =>
    requestJson<BootstrapPayload & { token: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  logout: () =>
    requestJson<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  updateProfile: (payload: {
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
  }) =>
    requestJson<BootstrapPayload>('/api/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  createBook: (payload: Record<string, unknown>) =>
    requestJson<BootstrapPayload>('/api/books', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateBook: (id: string, payload: Record<string, unknown>) =>
    requestJson<BootstrapPayload>(`/api/books/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteBook: (id: string) =>
    requestJson<BootstrapPayload>(`/api/books/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  toggleSaveBook: (id: string) =>
    requestJson<BootstrapPayload>(`/api/books/${encodeURIComponent(id)}/save`, {
      method: 'POST',
    }),

  // Cart & multi-book borrowing checkout
  addToCart: (payload: {
    bookId: string;
    mode: 'borrow' | 'exchange' | 'donate';
    offeredBookId?: string;
  }) =>
    requestJson<BootstrapPayload>('/api/cart', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  removeFromCart: (itemId: string) =>
    requestJson<BootstrapPayload>(`/api/cart/${encodeURIComponent(itemId)}`, {
      method: 'DELETE',
    }),

  checkoutCart: (payload: {
    deliveryMethod: string;
    deliveryAddress: string;
    recipientPhone: string;
    preferredWindow: string;
    distanceKm: number;
    dropoffCoords?: GeoPoint;
    note: string;
  }) =>
    requestJson<BootstrapPayload & { createdCount: number }>(
      '/api/cart/checkout',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  createWantedBook: (payload: Record<string, unknown>) =>
    requestJson<BootstrapPayload>('/api/wanted', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteWantedBook: (id: string) =>
    requestJson<BootstrapPayload>(`/api/wanted/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  offerWantedBook: (id: string, note: string) =>
    requestJson<BootstrapPayload & { requesterId?: string }>(
      `/api/wanted/${encodeURIComponent(id)}/offer`,
      {
        method: 'POST',
        body: JSON.stringify({ note }),
      }
    ),

  createRequest: (payload: Record<string, unknown>) =>
    requestJson<BootstrapPayload & { autoOrderId?: string | null }>(
      '/api/requests',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  respondRequest: (id: string, decision: 'accept' | 'decline') =>
    requestJson<BootstrapPayload & { orderId?: string }>(
      `/api/requests/${encodeURIComponent(id)}/respond`,
      {
        method: 'POST',
        body: JSON.stringify({ decision }),
      }
    ),

  cancelRequest: (id: string) =>
    requestJson<BootstrapPayload>(
      `/api/requests/${encodeURIComponent(id)}/cancel`,
      { method: 'POST' }
    ),

  advanceOrder: (id: string, nextStage: string, note: string, otp?: string) =>
    requestJson<BootstrapPayload>(
      `/api/orders/${encodeURIComponent(id)}/advance`,
      {
        method: 'POST',
        body: JSON.stringify({ nextStage, note, otp }),
      }
    ),

  scheduleReturn: (
    id: string,
    payload: { returnMethod: string; returnPickupDate: string; note: string }
  ) =>
    requestJson<BootstrapPayload>(
      `/api/orders/${encodeURIComponent(id)}/schedule-return`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  verifyReturn: (
    id: string,
    payload: {
      condition: BookCondition;
      note: string;
      otp?: string;
      rating?: number;
      review?: string;
    }
  ) =>
    requestJson<BootstrapPayload>(
      `/api/orders/${encodeURIComponent(id)}/verify-return`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  extendOrder: (id: string) =>
    requestJson<BootstrapPayload>(
      `/api/orders/${encodeURIComponent(id)}/extend`,
      { method: 'POST' }
    ),

  updateOrderLocation: (
    id: string,
    payload: { progress?: number; lat?: number; lng?: number; label?: string }
  ) =>
    requestJson<BootstrapPayload>(
      `/api/orders/${encodeURIComponent(id)}/location`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  // Fines
  markFinePaid: (fineId: string, paymentRef: string) =>
    requestJson<BootstrapPayload>(
      `/api/fines/${encodeURIComponent(fineId)}/mark-paid`,
      {
        method: 'POST',
        body: JSON.stringify({ paymentRef }),
      }
    ),

  // Notifications
  markNotificationsRead: () =>
    requestJson<BootstrapPayload>('/api/notifications/read-all', {
      method: 'POST',
    }),

  // Connections & Messages
  requestConnection: (targetUserId: string, note?: string) =>
    requestJson<BootstrapPayload>('/api/connections/request', {
      method: 'POST',
      body: JSON.stringify({ targetUserId, note }),
    }),

  respondConnection: (id: string, decision: 'accept' | 'decline') =>
    requestJson<BootstrapPayload>(
      `/api/connections/${encodeURIComponent(id)}/respond`,
      {
        method: 'POST',
        body: JSON.stringify({ decision }),
      }
    ),

  sendMessage: (payload: {
    toUserId: string;
    body: string;
    bookId?: string;
  }) =>
    requestJson<BootstrapPayload>('/api/messages', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Admin module endpoints
  adminApproveBook: (
    bookId: string,
    approvalStatus: BookApprovalStatus,
    rejectionReason?: string
  ) =>
    requestJson<BootstrapPayload>(
      `/api/admin/books/${encodeURIComponent(bookId)}/approval`,
      {
        method: 'POST',
        body: JSON.stringify({ approvalStatus, rejectionReason }),
      }
    ),

  adminDeleteBook: (bookId: string) =>
    requestJson<BootstrapPayload>(
      `/api/admin/books/${encodeURIComponent(bookId)}`,
      { method: 'DELETE' }
    ),

  adminToggleStudentSuspend: (studentId: string, suspended: boolean) =>
    requestJson<BootstrapPayload>(
      `/api/admin/students/${encodeURIComponent(studentId)}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify({ suspended }),
      }
    ),

  adminCreateCategory: (payload: {
    name: string;
    group: BookCategory;
    description: string;
  }) =>
    requestJson<BootstrapPayload>('/api/admin/categories', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  adminUpdateCategory: (
    id: string,
    payload: { name: string; group: BookCategory; description: string }
  ) =>
    requestJson<BootstrapPayload>(
      `/api/admin/categories/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }
    ),

  adminDeleteCategory: (id: string) =>
    requestJson<BootstrapPayload>(
      `/api/admin/categories/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    ),

  adminUpdateOrder: (
    orderId: string,
    payload: {
      nextStage?: string;
      deliveryPartner?: string;
      note?: string;
      cancelledReason?: string;
    }
  ) =>
    requestJson<BootstrapPayload>(
      `/api/admin/orders/${encodeURIComponent(orderId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }
    ),

  adminUpdateFineStatus: (fineId: string, paymentStatus: FinePaymentStatus) =>
    requestJson<BootstrapPayload>(
      `/api/admin/fines/${encodeURIComponent(fineId)}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify({ paymentStatus }),
      }
    ),

  adminUpdateSettings: (payload: Partial<PlatformSettings>) =>
    requestJson<BootstrapPayload>('/api/admin/settings', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  adminRunReminders: () =>
    requestJson<BootstrapPayload & { generatedCount: number }>(
      '/api/admin/reminders/run',
      { method: 'POST' }
    ),
};
