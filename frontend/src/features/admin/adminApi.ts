import {
  AuthRequestError,
  getApiBaseUrl,
  getStoredAuthToken,
} from '../auth/authApi';
import type {
  ActivityCategory,
  AdminActivityEntry,
  AdminAnalyticsData,
  AdminInquiryRecord,
  AdminInquiryStatus,
  AdminOverviewStats,
  AdminUserRecord,
  AuthUser,
  DbQueryResult,
  DbTableMeta,
  DbTableRowsResult,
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

export async function fetchAdminAnalytics(days = 14): Promise<{
  analytics: AdminAnalyticsData;
}> {
  return adminFetchJson(`/api/admin/analytics?days=${days}`, { method: 'GET' });
}

export async function pruneAdminActivity(days = 30): Promise<{
  ok: boolean;
  deletedCount: number;
}> {
  return adminFetchJson(`/api/admin/activity/prune?days=${days}`, { method: 'DELETE' });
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

export async function createAdminUser(payload: {
  fullName: string;
  workEmail: string;
  companyName: string;
  phoneNumber: string;
  jobTitle?: string;
  password: string;
  role?: UserRole;
  status?: UserStatus;
}): Promise<{ user: AdminUserRecord }> {
  return adminFetchJson('/api/admin/users', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateAdminUserProfile(
  userId: string,
  payload: {
    fullName?: string;
    workEmail?: string;
    companyName?: string;
    phoneNumber?: string;
    jobTitle?: string;
    newPassword?: string;
  },
): Promise<{ user: AdminUserRecord }> {
  return adminFetchJson(`/api/admin/users/${encodeURIComponent(userId)}/profile`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function bulkAdminUsers(
  userIds: string[],
  action: 'activate' | 'suspend' | 'make_admin' | 'revoke_admin',
): Promise<{ ok: boolean; updatedCount: number }> {
  return adminFetchJson('/api/admin/users/bulk', {
    method: 'POST',
    body: JSON.stringify({ userIds, action }),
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

export async function updateAdminInquiry(
  inquiryId: string,
  payload: {
    status?: AdminInquiryStatus;
    serviceName?: string;
    companyName?: string;
    workEmail?: string;
    contactNumber?: string;
    message?: string;
  },
): Promise<{ inquiry: AdminInquiryRecord }> {
  return adminFetchJson(`/api/admin/inquiries/${encodeURIComponent(inquiryId)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function deleteAdminInquiry(
  inquiryId: string,
): Promise<{ ok: boolean; id: string }> {
  return adminFetchJson(`/api/admin/inquiries/${encodeURIComponent(inquiryId)}`, {
    method: 'DELETE',
  });
}

/* Database Studio API */
export async function fetchDbTables(): Promise<{ tables: DbTableMeta[] }> {
  return adminFetchJson('/api/admin/db/tables', { method: 'GET' });
}

export async function fetchDbTableRows(
  table: string,
  options?: { limit?: number; offset?: number; search?: string },
): Promise<DbTableRowsResult> {
  const params = new URLSearchParams();
  if (options?.limit !== undefined) params.set('limit', String(options.limit));
  if (options?.offset !== undefined) params.set('offset', String(options.offset));
  if (options?.search?.trim()) params.set('search', options.search.trim());
  const qs = params.toString();
  return adminFetchJson(
    `/api/admin/db/tables/${encodeURIComponent(table)}/rows${qs ? `?${qs}` : ''}`,
    { method: 'GET' },
  );
}

export async function insertDbRow(
  table: string,
  values: Record<string, unknown>,
): Promise<{ row: Record<string, unknown> }> {
  return adminFetchJson(`/api/admin/db/tables/${encodeURIComponent(table)}/rows`, {
    method: 'POST',
    body: JSON.stringify({ values }),
  });
}

export async function updateDbRow(
  table: string,
  pkValue: string,
  updates: Record<string, unknown>,
): Promise<{ row: Record<string, unknown> }> {
  return adminFetchJson(
    `/api/admin/db/tables/${encodeURIComponent(table)}/rows/${encodeURIComponent(pkValue)}`,
    {
      method: 'PATCH',
      body: JSON.stringify({ updates }),
    },
  );
}

export async function deleteDbRow(
  table: string,
  pkValue: string,
): Promise<{ ok: boolean; id: string }> {
  return adminFetchJson(
    `/api/admin/db/tables/${encodeURIComponent(table)}/rows/${encodeURIComponent(pkValue)}`,
    {
      method: 'DELETE',
    },
  );
}

export async function executeDbSql(sql: string): Promise<{ result: DbQueryResult }> {
  return adminFetchJson('/api/admin/db/query', {
    method: 'POST',
    body: JSON.stringify({ sql }),
  });
}
