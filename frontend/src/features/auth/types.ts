export type UserRole = 'user' | 'admin';
export type UserStatus = 'active' | 'suspended';

export interface UserPermissions {
  canAccessPortal: boolean;
  canSubmitInquiries: boolean;
  canManageUsers: boolean;
  canManageInquiries: boolean;
  canViewActivityLogs: boolean;
  canExportData: boolean;
}

export interface AuthUser {
  id: string;
  fullName: string;
  workEmail: string;
  companyName: string;
  phoneNumber: string;
  jobTitle: string;
  role: UserRole;
  status?: UserStatus;
  permissions?: UserPermissions;
  adminNotes?: string;
  createdAt: string;
  lastLoginAt: string | null;
  lastVisitAt: string | null;
  lastIp?: string | null;
  lastUserAgent?: string | null;
  lastPath?: string | null;
  visitCount?: number;
}

export interface AdminUserRecord extends AuthUser {
  status: UserStatus;
  permissions: UserPermissions;
  adminNotes: string;
  inquiryCount: number;
  activityCount: number;
  visitCount: number;
}

export type ActivityCategory = 'auth' | 'navigation' | 'inquiry' | 'admin' | 'system';

export interface AdminActivityEntry {
  id: string;
  userId: string | null;
  actorEmail: string | null;
  actorName: string | null;
  eventType: string;
  category: ActivityCategory;
  path: string;
  summary: string;
  metadata: Record<string, unknown>;
  ipAddress: string | null;
  userAgent: string | null;
  sessionId: string | null;
  createdAt: string;
}

export interface AdminOverviewStats {
  totalUsers: number;
  activeUsersCount: number;
  suspendedUsersCount: number;
  adminUsersCount: number;
  onlineNowCount: number;
  activeUsers24h: number;
  totalInquiries: number;
  pendingInquiriesCount: number;
  totalEvents24h: number;
  pageViews24h: number;
  failedLogins24h: number;
  inquiries24h: number;
  topPaths: Array<{ path: string; hits: number }>;
  categoryBreakdown: Array<{ category: string; count: number }>;
}

export interface UserInspectorData {
  user: AdminUserRecord;
  inquiries: ClientInquiryRecord[];
  activities: AdminActivityEntry[];
}

export interface AdminAnalyticsData {
  dailySeries: Array<{
    date: string;
    events: number;
    pageViews: number;
    inquiries: number;
    signups: number;
    failedLogins: number;
  }>;
  hourlySeries24h: Array<{ hour: string; events: number }>;
  inquiriesByStatus: Array<{ status: string; count: number }>;
  inquiriesByService: Array<{ serviceName: string; count: number }>;
  emailHealth: Array<{ status: string; count: number }>;
  topPaths: Array<{ path: string; hits: number }>;
  categoryBreakdown: Array<{ category: string; count: number }>;
}

export interface DbColumnMeta {
  name: string;
  dataType: string;
  isNullable: boolean;
  isPrimaryKey: boolean;
  defaultValue: string | null;
}

export interface DbTableMeta {
  name: string;
  rowCount: number;
  columns: DbColumnMeta[];
}

export interface DbTableRowsResult {
  table: string;
  primaryKey: string;
  columns: DbColumnMeta[];
  rows: Array<Record<string, unknown>>;
  total: number;
  limit: number;
  offset: number;
}

export interface DbQueryResult {
  command: string;
  rowCount: number;
  fields: string[];
  rows: Array<Record<string, unknown>>;
  durationMs: number;
}

export type AdminInquiryStatus = 'received' | 'contacted' | 'qualified' | 'archived';
export type EmailDeliveryStatus = 'pending' | 'sent' | 'failed' | 'not_configured';

export interface AdminInquiryRecord {
  id: string;
  serviceSlug: string | null;
  serviceName: string;
  isGeneralGuidance: boolean;
  contactNumber: string;
  workEmail: string;
  companyName: string;
  message: string;
  sourcePath: string;
  capturedAt: string;
  status: AdminInquiryStatus;
  emailStatus: EmailDeliveryStatus;
  emailError: string | null;
  emailSentAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ClientInquiryRecord {
  id: string;
  serviceSlug: string | null;
  serviceName: string;
  companyName: string;
  message: string;
  status: string;
  createdAt: string;
}

export interface SignupPayload {
  fullName: string;
  workEmail: string;
  companyName: string;
  phoneNumber: string;
  jobTitle?: string;
  password: string;
}

export interface LoginPayload {
  workEmail: string;
  password: string;
}

export type AuthFieldName =
  | 'fullName'
  | 'workEmail'
  | 'companyName'
  | 'phoneNumber'
  | 'jobTitle'
  | 'password'
  | 'confirmPassword';

export type AuthFieldErrors = Partial<Record<AuthFieldName, string>>;

export interface AuthSuccessResponse {
  user: AuthUser;
  token?: string;
  inquiries: ClientInquiryRecord[];
}
