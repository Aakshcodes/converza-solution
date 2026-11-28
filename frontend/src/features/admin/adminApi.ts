import {
  AuthRequestError,
  getApiBaseUrl,
  getStoredAuthToken,
} from '../auth/authApi';
import type {
  ActivityCategory,
  AdminActivityEntry,
  AdminInquiryRecord,
  AdminInquiryStatus,
  AdminOverviewStats,
  AdminUserRecord,
  AuthUser,
  UserInspectorData,
  UserPermissions,
  UserRole,
  UserStatus,
} from '../auth/types';

async function adminFetchJson<T>(path: string, init?: RequestInit): Promise<T> {
  const base = getApiBaseUrl();
  if (!base) {
    throw new AuthRequestError('Backend API URL is not configured.', 0);
  }

  const token = getStoredAuthToken();
  const headers = new Headers(init?.headers);
  headers.set('Content-Type', 'application/json');
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  let response: Response;
  try {
    response = await fetch(`${base}${path}`, {
      ...init,
      credentials: 'include',
      headers,
    });
  } catch {
    throw new AuthRequestError(
      'Unable to reach the admin backend. Make sure the server is running.',
      0,
    );
  }

  let body: Record<string, unknown> | null = null;
  try {
    body = (await response.json()) as Record<string, unknown>;
  } catch {
    body = null;
  }

  if (!response.ok) {
    const msg =
      typeof body?.message === 'string' && body.message
        ? body.message
        : `Request failed with status ${response.status}.`;
    throw new AuthRequestError(msg, response.status);
  }

  return body as T;
}

export async function fetchAdminOverview(): Promise<{
  overview: AdminOverviewStats;
}> {
  return adminFetchJson('/api/admin/overview', { method: 'GET' });
}

export async function fetchAdminUsers(): Promise<{
  users: AdminUserRecord[];
  count: number;
}> {
  return adminFetchJson('/api/admin/users', { method: 'GET' });
}

export async function fetchAdminUserActivity(userId: string): Promise<UserInspectorData> {
  return adminFetchJson(`/api/admin/users/${encodeURIComponent(userId)}/activity`, {
    method: 'GET',
  });
}

export async function updateAdminUserRole(
  userId: string,
  role: UserRole,
): Promise<{ user: AuthUser }> {
  return adminFetchJson(`/api/admin/users/${encodeURIComponent(userId)}/role`, {
    method: 'PATCH',
    body: JSON.stringify({ role }),
  });
}

export async function updateAdminUserAccess(
  userId: string,
  payload: {
    status?: UserStatus;
    permissions?: Partial<UserPermissions>;
    adminNotes?: string;
  },
): Promise<{ user: AdminUserRecord }> {
  return adminFetchJson(`/api/admin/users/${encodeURIComponent(userId)}/access`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function deleteAdminUser(userId: string): Promise<{ ok: boolean; id: string }> {
  return adminFetchJson(`/api/admin/users/${encodeURIComponent(userId)}`, {
    method: 'DELETE',
  });
}

export async function fetchAdminActivity(filters?: {
  category?: ActivityCategory;
  userId?: string;
  search?: string;
  limit?: number;
}): Promise<{ items: AdminActivityEntry[]; count: number }> {
  const params = new URLSearchParams();
  if (filters?.category) params.set('category', filters.category);
  if (filters?.userId) params.set('userId', filters.userId);
  if (filters?.search?.trim()) params.set('search', filters.search.trim());
  if (filters?.limit) params.set('limit', String(filters.limit));
  const qs = params.toString();
  return adminFetchJson(`/api/admin/activity${qs ? `?${qs}` : ''}`, { method: 'GET' });
}

export async function fetchAdminInquiries(status?: AdminInquiryStatus): Promise<{
  items: AdminInquiryRecord[];
  count: number;
}> {
  const query = status ? `?status=${encodeURIComponent(status)}` : '';
  return adminFetchJson(`/api/admin/inquiries${query}`, { method: 'GET' });
}

export async function updateAdminInquiryStatus(
  inquiryId: string,
  status: AdminInquiryStatus,
): Promise<{ inquiry: AdminInquiryRecord }> {
  return adminFetchJson(`/api/admin/inquiries/${encodeURIComponent(inquiryId)}`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export async function deleteAdminInquiry(
  inquiryId: string,
): Promise<{ ok: boolean; id: string }> {
  return adminFetchJson(`/api/admin/inquiries/${encodeURIComponent(inquiryId)}`, {
    method: 'DELETE',
  });
}
