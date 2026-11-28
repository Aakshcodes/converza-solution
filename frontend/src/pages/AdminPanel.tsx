import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Ban,
  Building2,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  Globe,
  Inbox,
  KeyRound,
  Mail,
  Monitor,
  Phone,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '../components/ui/Badge';
import { Button, LinkButton } from '../components/ui/Button';
import {
  deleteAdminInquiry,
  deleteAdminUser,
  fetchAdminActivity,
  fetchAdminInquiries,
  fetchAdminOverview,
  fetchAdminUserActivity,
  fetchAdminUsers,
  updateAdminInquiryStatus,
  updateAdminUserAccess,
  updateAdminUserRole,
} from '../features/admin/adminApi';
import { AuthRequestError } from '../features/auth/authApi';
import { useOptionalAuth } from '../features/auth/authContextState';
import type {
  ActivityCategory,
  AdminActivityEntry,
  AdminInquiryRecord,
  AdminInquiryStatus,
  AdminOverviewStats,
  AdminUserRecord,
  UserInspectorData,
  UserPermissions,
  UserRole,
  UserStatus,
} from '../features/auth/types';
import { acquireBodyScrollLock } from '../utils/scrollLock';
import { useDocumentTitle } from '../utils/useDocumentTitle';
import { NotFound } from './NotFound';
import './admin.css';

type AdminTab = 'users' | 'activity' | 'inquiries';
type RoleFilter = 'all' | 'admin' | 'user';
type StatusFilter = 'all' | 'active' | 'suspended';
type ActivityFilter = 'all' | ActivityCategory;
type InquiryFilter = 'all' | AdminInquiryStatus;

const INQUIRY_STATUS_OPTIONS: ReadonlyArray<AdminInquiryStatus> = [
  'received',
  'contacted',
  'qualified',
  'archived',
];

const ACTIVITY_FILTER_OPTIONS: ReadonlyArray<ActivityFilter> = [
  'all',
  'auth',
  'navigation',
  'inquiry',
  'admin',
  'system',
];

const PERMISSION_META: ReadonlyArray<{
  key: keyof UserPermissions;
  label: string;
  description: string;
}> = [
  {
    key: 'canAccessPortal',
    label: 'Portal & Session Access',
    description: 'Allow user to sign in and keep active workspace sessions.',
  },
  {
    key: 'canSubmitInquiries',
    label: 'Submit Service Inquiries',
    description: 'Allow user to submit new scoped inquiries.',
  },
  {
    key: 'canManageUsers',
    label: 'Manage Users & Roles (Admin)',
    description: 'Promote/demote admins, suspend accounts, and edit permissions.',
  },
  {
    key: 'canManageInquiries',
    label: 'Manage All Inquiries (Admin)',
    description: 'View, update statuses, and remove submitted inquiries.',
  },
  {
    key: 'canViewActivityLogs',
    label: 'Monitor User Activity Logs (Admin)',
    description: 'Inspect live telemetry, routes, IPs, and user audit timelines.',
  },
  {
    key: 'canExportData',
    label: 'Export CSV Reports (Admin)',
    description: 'Download user, inquiry, and activity logs as CSV files.',
  },
];

function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return 'Never';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Unknown';
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatLastVisit(iso: string | null | undefined): string {
  if (!iso) return 'Never visited';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Unknown';
  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.floor(diffMs / 60_000);
  if (diffMin < 1) return `Just now · ${formatDateTime(iso)}`;
  if (diffMin < 60) return `${diffMin}m ago · ${formatDateTime(iso)}`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours}h ago · ${formatDateTime(iso)}`;
  return formatDateTime(iso);
}

function isOnlineRecently(iso: string | null | undefined): boolean {
  if (!iso) return false;
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return false;
  return Date.now() - ms <= 5 * 60_000;
}

function summarizeUserAgent(ua: string | null | undefined): string {
  if (!ua) return 'Unknown device';
  const browser = ua.includes('Edg/')
    ? 'Edge'
    : ua.includes('Chrome/')
      ? 'Chrome'
      : ua.includes('Firefox/')
        ? 'Firefox'
        : ua.includes('Safari/')
          ? 'Safari'
          : 'Browser';
  const os = ua.includes('Windows')
    ? 'Windows'
    : ua.includes('Mac OS')
      ? 'macOS'
      : ua.includes('Android')
        ? 'Android'
        : ua.includes('iPhone') || ua.includes('iPad')
          ? 'iOS'
          : ua.includes('Linux')
            ? 'Linux'
            : 'Device';
  return `${browser} · ${os}`;
}

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  return `"${str.replace(/"/g, '""')}"`;
}

function downloadCsv(filename: string, headers: string[], rows: unknown[][]): void {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function emailBadgeTone(status: AdminInquiryRecord['emailStatus']) {
  switch (status) {
    case 'sent':
      return 'success' as const;
    case 'failed':
      return 'error' as const;
    case 'pending':
      return 'warn' as const;
    default:
      return 'neutral' as const;
  }
}

function statusBadgeTone(status: AdminInquiryStatus) {
  switch (status) {
    case 'qualified':
      return 'success' as const;
    case 'contacted':
      return 'info' as const;
    case 'archived':
      return 'neutral' as const;
    default:
      return 'warn' as const;
  }
}

function activityCategoryTone(category: ActivityCategory) {
  switch (category) {
    case 'auth':
      return 'info' as const;
    case 'inquiry':
      return 'success' as const;
    case 'admin':
      return 'warn' as const;
    case 'navigation':
      return 'neutral' as const;
    default:
      return 'neutral' as const;
  }
}

export function AdminPanel() {
  const auth = useOptionalAuth();
  const isAdmin = auth?.user?.role === 'admin';

  useDocumentTitle(isAdmin ? 'Admin Panel' : 'Page Not Found');

  const [activeTab, setActiveTab] = useState<AdminTab>('users');
  const [liveRefresh, setLiveRefresh] = useState(false);

  const [overview, setOverview] = useState<AdminOverviewStats | null>(null);
  const [users, setUsers] = useState<AdminUserRecord[]>([]);
  const [activities, setActivities] = useState<AdminActivityEntry[]>([]);
  const [inquiries, setInquiries] = useState<AdminInquiryRecord[]>([]);

  const [isLoadingData, setIsLoadingData] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  const [userSearch, setUserSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  const [activitySearch, setActivitySearch] = useState('');
  const [activityFilter, setActivityFilter] = useState<ActivityFilter>('all');

  const [inquirySearch, setInquirySearch] = useState('');
  const [inquiryFilter, setInquiryFilter] = useState<InquiryFilter>('all');

  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [busyInquiryId, setBusyInquiryId] = useState<string | null>(null);
  const [confirmDeleteInquiryId, setConfirmDeleteInquiryId] = useState<string | null>(null);

  // User Inspector & Access Control Drawer state
  const [inspectorData, setInspectorData] = useState<UserInspectorData | null>(null);
  const [isLoadingInspector, setIsLoadingInspector] = useState(false);
  const [editStatus, setEditStatus] = useState<UserStatus>('active');
  const [editPermissions, setEditPermissions] = useState<UserPermissions | null>(null);
  const [editNotes, setEditNotes] = useState('');
  const [isSavingAccess, setIsSavingAccess] = useState(false);
  const [confirmDeleteUser, setConfirmDeleteUser] = useState(false);

  const canManageUsers = auth?.user?.permissions?.canManageUsers !== false;
  const canManageInquiries = auth?.user?.permissions?.canManageInquiries !== false;
  const canViewLogs = auth?.user?.permissions?.canViewActivityLogs !== false;
  const canExport = auth?.user?.permissions?.canExportData !== false;

  const loadAdminData = useCallback(async () => {
    if (!isAdmin) return;
    setIsLoadingData(true);
    setErrorMsg(null);
    try {
      const [overviewRes, usersRes, inquiriesRes, activityRes] = await Promise.all([
        fetchAdminOverview().catch(() => null),
        fetchAdminUsers(),
        canManageInquiries ? fetchAdminInquiries() : Promise.resolve({ items: [], count: 0 }),
        canViewLogs
          ? fetchAdminActivity({ limit: 150 })
          : Promise.resolve({ items: [], count: 0 }),
      ]);
      if (overviewRes?.overview) setOverview(overviewRes.overview);
      setUsers(usersRes.users);
      setInquiries(inquiriesRes.items);
      setActivities(activityRes.items);
    } catch (error) {
      const message =
        error instanceof AuthRequestError
          ? error.message
          : 'Unable to load admin records right now.';
      setErrorMsg(message);
    } finally {
      setIsLoadingData(false);
    }
  }, [isAdmin, canManageInquiries, canViewLogs]);

  useEffect(() => {
    if (isAdmin) {
      void loadAdminData();
    }
  }, [isAdmin, loadAdminData]);

  useEffect(() => {
    if (!isAdmin || !liveRefresh) return;
    const timer = window.setInterval(() => {
      void loadAdminData();
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [isAdmin, liveRefresh, loadAdminData]);

  useEffect(() => {
    if (!inspectorData) return;
    const release = acquireBodyScrollLock();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setInspectorData(null);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      release();
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [inspectorData]);

  const openUserInspector = async (userId: string) => {
    if (!canViewLogs) {
      setErrorMsg('You do not have permission to view user activity timelines.');
      return;
    }
    setIsLoadingInspector(true);
    setConfirmDeleteUser(false);
    setErrorMsg(null);
    try {
      const data = await fetchAdminUserActivity(userId);
      setInspectorData(data);
      setEditStatus(data.user.status ?? 'active');
      setEditPermissions(data.user.permissions);
      setEditNotes(data.user.adminNotes ?? '');
    } catch (error) {
      setErrorMsg(
        error instanceof AuthRequestError
          ? error.message
          : 'Unable to open user activity inspector.',
      );
    } finally {
      setIsLoadingInspector(false);
    }
  };

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      const uStatus = u.status ?? 'active';
      if (statusFilter !== 'all' && uStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        u.fullName.toLowerCase().includes(q) ||
        u.workEmail.toLowerCase().includes(q) ||
        u.phoneNumber.toLowerCase().includes(q) ||
        u.companyName.toLowerCase().includes(q) ||
        u.jobTitle.toLowerCase().includes(q) ||
        (u.lastIp ?? '').toLowerCase().includes(q) ||
        (u.lastPath ?? '').toLowerCase().includes(q)
      );
    });
  }, [users, userSearch, roleFilter, statusFilter]);

  const filteredActivities = useMemo(() => {
    const q = activitySearch.trim().toLowerCase();
    return activities.filter((item) => {
      if (activityFilter !== 'all' && item.category !== activityFilter) return false;
      if (!q) return true;
      return (
        (item.actorEmail ?? '').toLowerCase().includes(q) ||
        (item.actorName ?? '').toLowerCase().includes(q) ||
        item.eventType.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.path.toLowerCase().includes(q) ||
        (item.ipAddress ?? '').toLowerCase().includes(q) ||
        (item.sessionId ?? '').toLowerCase().includes(q)
      );
    });
  }, [activities, activitySearch, activityFilter]);

  const filteredInquiries = useMemo(() => {
    const q = inquirySearch.trim().toLowerCase();
    return inquiries.filter((item) => {
      if (inquiryFilter !== 'all' && item.status !== inquiryFilter) return false;
      if (!q) return true;
      return (
        item.id.toLowerCase().includes(q) ||
        item.companyName.toLowerCase().includes(q) ||
        item.workEmail.toLowerCase().includes(q) ||
        item.contactNumber.toLowerCase().includes(q) ||
        item.serviceName.toLowerCase().includes(q) ||
        item.message.toLowerCase().includes(q)
      );
    });
  }, [inquiries, inquirySearch, inquiryFilter]);

  const adminCount = useMemo(
    () => overview?.adminUsersCount ?? users.filter((u) => u.role === 'admin').length,
    [overview, users],
  );
  const suspendedCount = useMemo(
    () => overview?.suspendedUsersCount ?? users.filter((u) => u.status === 'suspended').length,
    [overview, users],
  );
  const onlineNowCount = useMemo(
    () => overview?.onlineNowCount ?? users.filter((u) => isOnlineRecently(u.lastVisitAt)).length,
    [overview, users],
  );
  const pendingInquiriesCount = useMemo(
    () =>
      overview?.pendingInquiriesCount ??
      inquiries.filter((i) => i.status === 'received').length,
    [overview, inquiries],
  );

  if (auth?.isLoading) {
    return (
      <section className="section-block" aria-busy="true">
        <div className="container">
          <div className="surface-card" style={{ padding: 'var(--space-8)', minHeight: 220 }} />
        </div>
      </section>
    );
  }

  // Stealth guard: non-admins and guests see a standard 404 page
  if (!isAdmin || !auth?.user) {
    return <NotFound />;
  }

  const handleToggleRole = async (targetUser: AdminUserRecord) => {
    if (busyUserId) return;
    const nextRole: UserRole = targetUser.role === 'admin' ? 'user' : 'admin';
    setBusyUserId(targetUser.id);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const res = await updateAdminUserRole(targetUser.id, nextRole);
      setUsers((prev) =>
        prev.map((u) =>
          u.id === targetUser.id
            ? {
                ...u,
                role: res.user.role,
                permissions: res.user.permissions ?? u.permissions,
              }
            : u,
        ),
      );
      if (inspectorData?.user.id === targetUser.id) {
        setInspectorData((prev) =>
          prev
            ? {
                ...prev,
                user: {
                  ...prev.user,
                  role: res.user.role,
                  permissions: res.user.permissions ?? prev.user.permissions,
                },
              }
            : null,
        );
        if (res.user.permissions) setEditPermissions(res.user.permissions);
      }
      setNoticeMsg(
        nextRole === 'admin'
          ? `${targetUser.fullName} (${targetUser.workEmail}) now has admin access.`
          : `Admin access revoked for ${targetUser.fullName} (${targetUser.workEmail}).`,
      );
    } catch (error) {
      setErrorMsg(
        error instanceof AuthRequestError
          ? error.message
          : 'Unable to update user role right now.',
      );
    } finally {
      setBusyUserId(null);
    }
  };

  const handleQuickSuspendToggle = async (targetUser: AdminUserRecord) => {
    if (busyUserId) return;
    const nextStatus: UserStatus = targetUser.status === 'suspended' ? 'active' : 'suspended';
    setBusyUserId(targetUser.id);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const res = await updateAdminUserAccess(targetUser.id, { status: nextStatus });
      setUsers((prev) =>
        prev.map((u) => (u.id === targetUser.id ? { ...u, status: res.user.status } : u)),
      );
      setNoticeMsg(
        nextStatus === 'suspended'
          ? `${targetUser.fullName} has been suspended and blocked from signing in.`
          : `${targetUser.fullName} has been reactivated.`,
      );
    } catch (error) {
      setErrorMsg(
        error instanceof AuthRequestError
          ? error.message
          : 'Unable to update user status right now.',
      );
    } finally {
      setBusyUserId(null);
    }
  };

  const handleSaveInspectorAccess = async () => {
    if (!inspectorData || !editPermissions || isSavingAccess) return;
    setIsSavingAccess(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const res = await updateAdminUserAccess(inspectorData.user.id, {
        status: editStatus,
        permissions: editPermissions,
        adminNotes: editNotes,
      });
      setUsers((prev) =>
        prev.map((u) =>
          u.id === res.user.id
            ? {
                ...u,
                status: res.user.status,
                permissions: res.user.permissions,
                adminNotes: res.user.adminNotes,
              }
            : u,
        ),
      );
      setInspectorData((prev) => (prev ? { ...prev, user: { ...prev.user, ...res.user } } : null));
      setNoticeMsg(`Saved access control settings for ${res.user.workEmail}.`);
    } catch (error) {
      setErrorMsg(
        error instanceof AuthRequestError
          ? error.message
          : 'Unable to save access control settings.',
      );
    } finally {
      setIsSavingAccess(false);
    }
  };

  const handleDeleteUser = async (targetUser: AdminUserRecord) => {
    if (busyUserId) return;
    setBusyUserId(targetUser.id);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      await deleteAdminUser(targetUser.id);
      setUsers((prev) => prev.filter((u) => u.id !== targetUser.id));
      if (inspectorData?.user.id === targetUser.id) {
        setInspectorData(null);
      }
      setNoticeMsg(`Removed user account ${targetUser.workEmail}.`);
    } catch (error) {
      setErrorMsg(
        error instanceof AuthRequestError ? error.message : 'Unable to delete user right now.',
      );
    } finally {
      setBusyUserId(null);
      setConfirmDeleteUser(false);
    }
  };

  const handleInquiryStatusChange = async (
    inquiryId: string,
    nextStatus: AdminInquiryStatus,
  ) => {
    if (busyInquiryId) return;
    setBusyInquiryId(inquiryId);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const res = await updateAdminInquiryStatus(inquiryId, nextStatus);
      setInquiries((prev) =>
        prev.map((item) => (item.id === inquiryId ? res.inquiry : item)),
      );
      setNoticeMsg(`Inquiry ${inquiryId.slice(0, 12)} updated to "${nextStatus}".`);
    } catch (error) {
      setErrorMsg(
        error instanceof AuthRequestError
          ? error.message
          : 'Unable to update inquiry status right now.',
      );
    } finally {
      setBusyInquiryId(null);
    }
  };

  const handleDeleteInquiry = async (inquiryId: string) => {
    if (busyInquiryId) return;
    setBusyInquiryId(inquiryId);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      await deleteAdminInquiry(inquiryId);
      setInquiries((prev) => prev.filter((item) => item.id !== inquiryId));
      setNoticeMsg(`Deleted inquiry ${inquiryId.slice(0, 12)}.`);
    } catch (error) {
      setErrorMsg(
        error instanceof AuthRequestError
          ? error.message
          : 'Unable to delete inquiry right now.',
      );
    } finally {
      setBusyInquiryId(null);
      setConfirmDeleteInquiryId(null);
    }
  };

  const handleExportActiveTab = () => {
    if (activeTab === 'users') {
      downloadCsv(
        'converza-users.csv',
        [
          'ID',
          'Full Name',
          'Work Email',
          'Phone',
          'Company',
          'Role',
          'Status',
          'Visit Count',
          'Last Visit',
          'Last Path',
          'Last IP',
          'Inquiries',
        ],
        filteredUsers.map((u) => [
          u.id,
          u.fullName,
          u.workEmail,
          u.phoneNumber,
          u.companyName,
          u.role,
          u.status,
          u.visitCount,
          u.lastVisitAt ?? u.lastLoginAt ?? '',
          u.lastPath ?? '',
          u.lastIp ?? '',
          u.inquiryCount,
        ]),
      );
      return;
    }

    if (activeTab === 'activity') {
      downloadCsv(
        'converza-activity-logs.csv',
        ['Timestamp', 'Category', 'Event', 'Actor Name', 'Actor Email', 'Path', 'IP', 'Summary'],
        filteredActivities.map((a) => [
          a.createdAt,
          a.category,
          a.eventType,
          a.actorName ?? '',
          a.actorEmail ?? '',
          a.path,
          a.ipAddress ?? '',
          a.summary,
        ]),
      );
      return;
    }

    downloadCsv(
      'converza-inquiries.csv',
      ['ID', 'Service', 'Company', 'Work Email', 'Contact', 'Status', 'Email Status', 'Created At', 'Message'],
      filteredInquiries.map((i) => [
        i.id,
        i.serviceName,
        i.companyName,
        i.workEmail,
        i.contactNumber,
        i.status,
        i.emailStatus,
        i.createdAt,
        i.message,
      ]),
    );
  };

  return (
    <section className="admin-page" aria-labelledby="admin-console-heading">
      <div className="container">
        <div className="surface-card admin-header-card">
          <div className="admin-header-meta">
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
              <Badge tone="info">
                <ShieldCheck size={13} aria-hidden="true" />
                <span>DB-Verified Admin Console</span>
              </Badge>
              <span className="text-caption">{auth.user.workEmail}</span>
            </div>
            <h1 id="admin-console-heading" className="heading-page">
              Workspace Control &amp; Activity Monitor
            </h1>
            <p className="text-body" style={{ margin: 0 }}>
              Full access governance, real-time user activity tracking, session &amp; device
              telemetry, and complete inquiry management.
            </p>
          </div>

          <div className="admin-header-actions">
            <button
              type="button"
              className={`admin-live-pill ${liveRefresh ? 'is-on' : ''}`}
              aria-pressed={liveRefresh}
              onClick={() => setLiveRefresh((prev) => !prev)}
            >
              <span className="admin-pulse-dot" aria-hidden="true" />
              <span>{liveRefresh ? 'Live 15s On' : 'Live Sync Off'}</span>
            </button>

            <Button
              variant="secondary"
              size="sm"
              onClick={() => void loadAdminData()}
              disabled={isLoadingData}
            >
              <RefreshCw size={14} aria-hidden="true" />
              <span>{isLoadingData ? 'Refreshing...' : 'Refresh'}</span>
            </Button>

            {canExport ? (
              <Button variant="secondary" size="sm" onClick={handleExportActiveTab}>
                <Download size={14} aria-hidden="true" />
                <span>Export CSV</span>
              </Button>
            ) : null}

            <LinkButton to="/login" variant="ghost" size="sm">
              Client Portal
            </LinkButton>
          </div>
        </div>

        <div className="admin-kpi-grid" aria-label="Workspace monitoring metrics">
          <article className="surface-card admin-kpi-card">
            <span className="admin-kpi-label">
              <span
                style={{ width: 8, height: 8, borderRadius: '50%', background: '#10b981' }}
                aria-hidden="true"
              />
              <span>Online Now</span>
            </span>
            <span className="admin-kpi-value">{onlineNowCount}</span>
            <span className="admin-kpi-sub">Active in last 5 min</span>
          </article>

          <article className="surface-card admin-kpi-card">
            <span className="admin-kpi-label">
              <Activity size={13} aria-hidden="true" />
              <span>Active (24h)</span>
            </span>
            <span className="admin-kpi-value">{overview?.activeUsers24h ?? users.length}</span>
            <span className="admin-kpi-sub">Unique users today</span>
          </article>

          <article className="surface-card admin-kpi-card">
            <span className="admin-kpi-label">
              <Users size={13} aria-hidden="true" />
              <span>Users &amp; Admins</span>
            </span>
            <span className="admin-kpi-value">{overview?.totalUsers ?? users.length}</span>
            <span className="admin-kpi-sub">
              {adminCount} admins · {suspendedCount} suspended
            </span>
          </article>

          <article className="surface-card admin-kpi-card">
            <span className="admin-kpi-label">
              <Globe size={13} aria-hidden="true" />
              <span>Events (24h)</span>
            </span>
            <span className="admin-kpi-value">{overview?.totalEvents24h ?? activities.length}</span>
            <span className="admin-kpi-sub">{overview?.pageViews24h ?? 0} page views</span>
          </article>

          <article className="surface-card admin-kpi-card">
            <span className="admin-kpi-label">
              <AlertTriangle size={13} aria-hidden="true" />
              <span>Auth Alerts</span>
            </span>
            <span className="admin-kpi-value">{overview?.failedLogins24h ?? 0}</span>
            <span className="admin-kpi-sub">Failed / blocked 24h</span>
          </article>

          <article className="surface-card admin-kpi-card">
            <span className="admin-kpi-label">
              <Inbox size={13} aria-hidden="true" />
              <span>Inquiries</span>
            </span>
            <span className="admin-kpi-value">{overview?.totalInquiries ?? inquiries.length}</span>
            <span className="admin-kpi-sub">{pendingInquiriesCount} new received</span>
          </article>
        </div>

        {errorMsg ? (
          <div className="admin-banner admin-banner--error" role="alert">
            <span>{errorMsg}</span>
          </div>
        ) : null}

        {noticeMsg ? (
          <div className="admin-banner admin-banner--success" role="status">
            <span>{noticeMsg}</span>
          </div>
        ) : null}

        <div className="admin-toolbar">
          <div className="admin-tabs" role="tablist" aria-label="Admin sections">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'users'}
              className={`admin-tab-btn ${activeTab === 'users' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('users')}
            >
              <Users size={15} aria-hidden="true" />
              <span>Users &amp; Access</span>
              <span className="admin-tab-count">{users.length}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'activity'}
              className={`admin-tab-btn ${activeTab === 'activity' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('activity')}
            >
              <Activity size={15} aria-hidden="true" />
              <span>Live Activity</span>
              <span className="admin-tab-count">{activities.length}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'inquiries'}
              className={`admin-tab-btn ${activeTab === 'inquiries' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('inquiries')}
            >
              <Inbox size={15} aria-hidden="true" />
              <span>All Inquiries</span>
              <span className="admin-tab-count">{inquiries.length}</span>
            </button>
          </div>

          {activeTab === 'users' ? (
            <div className="admin-filters-row">
              <div className="admin-search-wrap">
                <Search size={14} className="admin-search-icon" aria-hidden="true" />
                <input
                  type="search"
                  className="admin-search-input"
                  placeholder="Search name, email, phone, IP, path..."
                  aria-label="Search users"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                />
              </div>
              <div className="admin-filter-pills" role="group" aria-label="Filter users by role">
                {(['all', 'admin', 'user'] as const).map((roleOption) => (
                  <button
                    key={roleOption}
                    type="button"
                    className={`admin-filter-pill ${roleFilter === roleOption ? 'is-active' : ''}`}
                    onClick={() => setRoleFilter(roleOption)}
                  >
                    {roleOption === 'all' ? 'All roles' : `${roleOption}s`}
                  </button>
                ))}
              </div>
              <div className="admin-filter-pills" role="group" aria-label="Filter users by status">
                {(['all', 'active', 'suspended'] as const).map((stOption) => (
                  <button
                    key={stOption}
                    type="button"
                    className={`admin-filter-pill ${statusFilter === stOption ? 'is-active' : ''}`}
                    onClick={() => setStatusFilter(stOption)}
                  >
                    {stOption === 'all' ? 'All statuses' : stOption}
                  </button>
                ))}
              </div>
            </div>
          ) : activeTab === 'activity' ? (
            <div className="admin-filters-row">
              <div className="admin-search-wrap">
                <Search size={14} className="admin-search-icon" aria-hidden="true" />
                <input
                  type="search"
                  className="admin-search-input"
                  placeholder="Search user, email, route, IP, summary..."
                  aria-label="Search activity logs"
                  value={activitySearch}
                  onChange={(e) => setActivitySearch(e.target.value)}
                />
              </div>
              <div className="admin-filter-pills" role="group" aria-label="Filter activity category">
                {ACTIVITY_FILTER_OPTIONS.map((catOption) => (
                  <button
                    key={catOption}
                    type="button"
                    className={`admin-filter-pill ${activityFilter === catOption ? 'is-active' : ''}`}
                    onClick={() => setActivityFilter(catOption)}
                  >
                    {catOption}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="admin-filters-row">
              <div className="admin-search-wrap">
                <Search size={14} className="admin-search-icon" aria-hidden="true" />
                <input
                  type="search"
                  className="admin-search-input"
                  placeholder="Search company, email, phone, message..."
                  aria-label="Search inquiries"
                  value={inquirySearch}
                  onChange={(e) => setInquirySearch(e.target.value)}
                />
              </div>
              <div className="admin-filter-pills" role="group" aria-label="Filter inquiries by status">
                {(['all', ...INQUIRY_STATUS_OPTIONS] as const).map((statusOption) => (
                  <button
                    key={statusOption}
                    type="button"
                    className={`admin-filter-pill ${inquiryFilter === statusOption ? 'is-active' : ''}`}
                    onClick={() => setInquiryFilter(statusOption)}
                  >
                    {statusOption}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {activeTab === 'users' ? (
          filteredUsers.length > 0 ? (
            <div className="admin-users-grid">
              {filteredUsers.map((u) => {
                const isSelf = u.id === auth.user?.id;
                const online = isOnlineRecently(u.lastVisitAt ?? u.lastLoginAt);
                const isSuspended = u.status === 'suspended';
                const initials = u.fullName
                  .split(/\s+/)
                  .slice(0, 2)
                  .map((p) => p[0]?.toUpperCase() ?? '')
                  .join('');

                return (
                  <article
                    key={u.id}
                    className={`surface-card admin-user-card ${
                      isSuspended ? 'admin-user-card--suspended' : ''
                    }`}
                  >
                    <div className="admin-user-top">
                      <div className="admin-user-identity">
                        <div className="admin-user-avatar" aria-hidden="true">
                          {initials || 'U'}
                          {online ? (
                            <span className="admin-online-indicator" title="Online recently" />
                          ) : null}
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <div className="admin-user-name-row">
                            <h2 className="admin-user-name">{u.fullName}</h2>
                            <Badge tone={u.role === 'admin' ? 'info' : 'neutral'}>
                              {u.role === 'admin' ? 'Admin' : 'User'}
                            </Badge>
                            <Badge tone={isSuspended ? 'error' : 'success'}>
                              {isSuspended ? 'Suspended' : 'Active'}
                            </Badge>
                            {isSelf ? <Badge tone="warn">You</Badge> : null}
                          </div>
                          <p className="admin-user-company">
                            {u.jobTitle ? `${u.jobTitle} · ` : ''}
                            {u.companyName}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="admin-user-details">
                      <div className="admin-detail-item">
                        <span className="admin-detail-label">
                          <Mail size={11} aria-hidden="true" />
                          <span>Email</span>
                        </span>
                        <a href={`mailto:${u.workEmail}`} className="admin-detail-value">
                          {u.workEmail}
                        </a>
                      </div>

                      <div className="admin-detail-item">
                        <span className="admin-detail-label">
                          <Phone size={11} aria-hidden="true" />
                          <span>Contact</span>
                        </span>
                        <a href={`tel:${u.phoneNumber}`} className="admin-detail-value">
                          {u.phoneNumber}
                        </a>
                      </div>

                      <div className="admin-detail-item">
                        <span className="admin-detail-label">
                          <Clock size={11} aria-hidden="true" />
                          <span>Last Visit ({u.visitCount ?? 0} visits)</span>
                        </span>
                        <span className="admin-detail-value">
                          {formatLastVisit(u.lastVisitAt ?? u.lastLoginAt)}
                        </span>
                      </div>

                      <div className="admin-detail-item">
                        <span className="admin-detail-label">
                          <Monitor size={11} aria-hidden="true" />
                          <span>Last Route · Device</span>
                        </span>
                        <span className="admin-detail-value">
                          {u.lastPath ?? '/'} · {summarizeUserAgent(u.lastUserAgent)}
                          {u.lastIp ? ` (${u.lastIp})` : ''}
                        </span>
                      </div>

                      <div className="admin-detail-item">
                        <span className="admin-detail-label">
                          <Inbox size={11} aria-hidden="true" />
                          <span>Inquiries · Events</span>
                        </span>
                        <span className="admin-detail-value">
                          {u.inquiryCount} inquiries · {u.activityCount ?? 0} tracked actions
                        </span>
                      </div>

                      <div className="admin-detail-item">
                        <span className="admin-detail-label">
                          <KeyRound size={11} aria-hidden="true" />
                          <span>Portal / Inquiry Access</span>
                        </span>
                        <span className="admin-detail-value">
                          Portal: {u.permissions?.canAccessPortal !== false ? 'Allowed' : 'Blocked'} ·
                          Inquiries: {u.permissions?.canSubmitInquiries !== false ? 'Allowed' : 'Blocked'}
                        </span>
                      </div>
                    </div>

                    <div className="admin-user-actions">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => void openUserInspector(u.id)}
                        disabled={isLoadingInspector}
                      >
                        <Eye size={14} aria-hidden="true" />
                        <span>Inspect &amp; Access</span>
                      </Button>

                      {!isSelf && canManageUsers ? (
                        <div className="admin-user-btn-group">
                          <Button
                            variant={isSuspended ? 'secondary' : 'ghost'}
                            size="sm"
                            disabled={busyUserId === u.id}
                            onClick={() => void handleQuickSuspendToggle(u)}
                          >
                            {isSuspended ? (
                              <>
                                <CheckCircle2 size={14} aria-hidden="true" />
                                <span>Activate</span>
                              </>
                            ) : (
                              <>
                                <Ban size={14} aria-hidden="true" />
                                <span>Suspend</span>
                              </>
                            )}
                          </Button>

                          <Button
                            variant={u.role === 'admin' ? 'secondary' : 'primary'}
                            size="sm"
                            disabled={busyUserId === u.id}
                            onClick={() => void handleToggleRole(u)}
                          >
                            {u.role === 'admin' ? (
                              <>
                                <ShieldAlert size={14} aria-hidden="true" />
                                <span>Revoke Admin</span>
                              </>
                            ) : (
                              <>
                                <UserCheck size={14} aria-hidden="true" />
                                <span>Make Admin</span>
                              </>
                            )}
                          </Button>
                        </div>
                      ) : (
                        <span className="text-caption">
                          {isSelf ? 'Current admin session' : 'Read-only view'}
                        </span>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="surface-card admin-empty-card">
              {isLoadingData ? 'Loading registered users...' : 'No users match the current filter.'}
            </div>
          )
        ) : activeTab === 'activity' ? (
          <div>
            {overview && overview.topPaths.length > 0 ? (
              <div className="surface-card admin-routes-strip">
                <span className="admin-detail-label">
                  <Globe size={12} aria-hidden="true" />
                  <span>Top Visited Routes (Last 7 Days)</span>
                </span>
                <div className="admin-routes-grid">
                  {overview.topPaths.map((tp) => (
                    <div key={tp.path} className="admin-route-chip">
                      <span className="admin-route-path">{tp.path}</span>
                      <span className="admin-route-hits">{tp.hits} views</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {filteredActivities.length > 0 ? (
              <div className="admin-activity-list">
                {filteredActivities.map((act) => (
                  <article key={act.id} className="surface-card admin-activity-card">
                    <div className="admin-activity-top">
                      <div className="admin-activity-badges">
                        <Badge tone={activityCategoryTone(act.category)}>{act.category}</Badge>
                        <Badge tone="neutral">{act.eventType}</Badge>
                        <span className="admin-inquiry-id">{act.path}</span>
                      </div>
                      <span className="text-caption">{formatDateTime(act.createdAt)}</span>
                    </div>

                    <p className="admin-activity-summary">{act.summary}</p>

                    <div className="admin-activity-meta">
                      <span>
                        Actor:{' '}
                        {act.userId ? (
                          <button
                            type="button"
                            className="admin-actor-link"
                            onClick={() => void openUserInspector(act.userId!)}
                          >
                            {act.actorName ?? act.actorEmail ?? act.userId}
                            {act.actorEmail ? ` (${act.actorEmail})` : ''}
                          </button>
                        ) : (
                          <strong>{act.actorEmail ?? 'Anonymous visitor'}</strong>
                        )}
                      </span>
                      <span>Device: {summarizeUserAgent(act.userAgent)}</span>
                      {act.ipAddress ? <span>IP: {act.ipAddress}</span> : null}
                      {act.sessionId ? <span>Session: {act.sessionId}</span> : null}
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="surface-card admin-empty-card">
                {canViewLogs
                  ? isLoadingData
                    ? 'Loading live activity feed...'
                    : 'No tracked activities match the current filter yet.'
                  : 'You do not have permission to view activity logs.'}
              </div>
            )}
          </div>
        ) : filteredInquiries.length > 0 ? (
          <div className="admin-inquiries-list">
            {filteredInquiries.map((inq) => (
              <article key={inq.id} className="surface-card admin-inquiry-card">
                <div className="admin-inquiry-head">
                  <div className="admin-inquiry-title-group">
                    <div className="admin-inquiry-badges">
                      <Badge tone={statusBadgeTone(inq.status)}>{inq.status}</Badge>
                      <Badge tone="neutral">{inq.serviceName}</Badge>
                      {inq.isGeneralGuidance ? <Badge tone="info">General guidance</Badge> : null}
                      <Badge tone={emailBadgeTone(inq.emailStatus)}>
                        Email: {inq.emailStatus}
                      </Badge>
                    </div>
                    <span className="admin-inquiry-id">
                      Ref: {inq.id} · Source: {inq.sourcePath}
                      {inq.serviceSlug ? (
                        <>
                          {' '}
                          ·{' '}
                          <Link
                            to={`/services/${inq.serviceSlug}`}
                            style={{ textDecoration: 'underline' }}
                          >
                            View service
                          </Link>
                        </>
                      ) : null}
                    </span>
                  </div>

                  <div className="admin-status-control">
                    <label htmlFor={`inq-status-${inq.id}`} className="text-caption">
                      Status
                    </label>
                    <select
                      id={`inq-status-${inq.id}`}
                      className="admin-status-select"
                      value={inq.status}
                      disabled={busyInquiryId === inq.id || !canManageInquiries}
                      onChange={(e) =>
                        void handleInquiryStatusChange(
                          inq.id,
                          e.target.value as AdminInquiryStatus,
                        )
                      }
                    >
                      {INQUIRY_STATUS_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>

                    {canManageInquiries ? (
                      confirmDeleteInquiryId === inq.id ? (
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={busyInquiryId === inq.id}
                          onClick={() => void handleDeleteInquiry(inq.id)}
                        >
                          Confirm Delete
                        </Button>
                      ) : (
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={`Delete inquiry ${inq.id}`}
                          onClick={() => setConfirmDeleteInquiryId(inq.id)}
                        >
                          <Trash2 size={14} aria-hidden="true" />
                        </Button>
                      )
                    ) : null}
                  </div>
                </div>

                <div className="admin-inquiry-meta-grid">
                  <div className="admin-detail-item">
                    <span className="admin-detail-label">
                      <Building2 size={11} aria-hidden="true" />
                      <span>Company</span>
                    </span>
                    <span className="admin-detail-value">{inq.companyName}</span>
                  </div>

                  <div className="admin-detail-item">
                    <span className="admin-detail-label">
                      <Mail size={11} aria-hidden="true" />
                      <span>Work Email</span>
                    </span>
                    <a href={`mailto:${inq.workEmail}`} className="admin-detail-value">
                      {inq.workEmail}
                    </a>
                  </div>

                  <div className="admin-detail-item">
                    <span className="admin-detail-label">
                      <Phone size={11} aria-hidden="true" />
                      <span>Contact Number</span>
                    </span>
                    <a href={`tel:${inq.contactNumber}`} className="admin-detail-value">
                      {inq.contactNumber}
                    </a>
                  </div>

                  <div className="admin-detail-item">
                    <span className="admin-detail-label">
                      <Clock size={11} aria-hidden="true" />
                      <span>Submitted</span>
                    </span>
                    <span className="admin-detail-value">{formatDateTime(inq.createdAt)}</span>
                  </div>
                </div>

                <p className="admin-inquiry-message">{inq.message}</p>

                <div className="admin-inquiry-footer">
                  <span>Captured: {formatDateTime(inq.capturedAt)}</span>
                  <span>
                    {inq.emailSentAt
                      ? `Notification sent: ${formatDateTime(inq.emailSentAt)}`
                      : inq.emailError
                        ? `Email error: ${inq.emailError}`
                        : `Last updated: ${formatDateTime(inq.updatedAt)}`}
                  </span>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="surface-card admin-empty-card">
            {isLoadingData ? 'Loading inquiries...' : 'No inquiries match the current filter.'}
          </div>
        )}
      </div>

      {/* User Inspector & Access Control Drawer */}
      {inspectorData ? (
        <div
          className="admin-drawer-backdrop"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setInspectorData(null);
          }}
        >
          <aside
            className="admin-drawer-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="inspector-heading"
          >
            <div className="admin-drawer-header">
              <div style={{ minWidth: 0 }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 6 }}>
                  <Badge tone={inspectorData.user.role === 'admin' ? 'info' : 'neutral'}>
                    {inspectorData.user.role}
                  </Badge>
                  <Badge tone={editStatus === 'suspended' ? 'error' : 'success'}>
                    {editStatus}
                  </Badge>
                </div>
                <h2 id="inspector-heading" className="heading-card">
                  {inspectorData.user.fullName}
                </h2>
                <p className="text-caption" style={{ margin: '4px 0 0' }}>
                  {inspectorData.user.workEmail} · {inspectorData.user.phoneNumber}
                </p>
              </div>
              <button
                type="button"
                className="mobile-nav-close"
                aria-label="Close user inspector"
                onClick={() => setInspectorData(null)}
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <div className="admin-drawer-body">
              <div className="admin-drawer-section">
                <h3 className="admin-drawer-section-title">Session &amp; Device Footprint</h3>
                <div className="admin-user-details" style={{ padding: 0, border: 0, background: 'transparent' }}>
                  <div className="admin-detail-item">
                    <span className="admin-detail-label">Last Visit</span>
                    <span className="admin-detail-value">
                      {formatLastVisit(inspectorData.user.lastVisitAt)}
                    </span>
                  </div>
                  <div className="admin-detail-item">
                    <span className="admin-detail-label">Total Visits</span>
                    <span className="admin-detail-value">
                      {inspectorData.user.visitCount ?? 0} sessions
                    </span>
                  </div>
                  <div className="admin-detail-item">
                    <span className="admin-detail-label">Last Route</span>
                    <span className="admin-detail-value">
                      {inspectorData.user.lastPath ?? '/'}
                    </span>
                  </div>
                  <div className="admin-detail-item">
                    <span className="admin-detail-label">IP &amp; Browser</span>
                    <span className="admin-detail-value">
                      {inspectorData.user.lastIp ?? 'Unknown'} ·{' '}
                      {summarizeUserAgent(inspectorData.user.lastUserAgent)}
                    </span>
                  </div>
                </div>
              </div>

              {canManageUsers ? (
                <div className="admin-drawer-section">
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <h3 className="admin-drawer-section-title">
                      <SlidersHorizontal size={12} style={{ display: 'inline', marginRight: 5 }} aria-hidden="true" />
                      Full Access Control
                    </h3>
                    {inspectorData.user.id !== auth.user.id ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => void handleToggleRole(inspectorData.user)}
                        disabled={busyUserId === inspectorData.user.id}
                      >
                        {inspectorData.user.role === 'admin' ? 'Revoke Admin Role' : 'Promote to Admin'}
                      </Button>
                    ) : null}
                  </div>

                  {inspectorData.user.id !== auth.user.id ? (
                    <div className="admin-filter-pills" role="group" aria-label="Account status">
                      {(['active', 'suspended'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          className={`admin-filter-pill ${editStatus === st ? 'is-active' : ''}`}
                          onClick={() => setEditStatus(st)}
                        >
                          Status: {st}
                        </button>
                      ))}
                    </div>
                  ) : null}

                  {editPermissions ? (
                    <div className="admin-perms-grid">
                      {PERMISSION_META.map((perm) => {
                        const disabled =
                          inspectorData.user.id === auth.user?.id && perm.key === 'canManageUsers';
                        return (
                          <label key={perm.key} className="admin-perm-toggle">
                            <input
                              type="checkbox"
                              checked={Boolean(editPermissions[perm.key])}
                              disabled={disabled}
                              onChange={(e) =>
                                setEditPermissions((prev) =>
                                  prev ? { ...prev, [perm.key]: e.target.checked } : prev,
                                )
                              }
                            />
                            <span>
                              <span className="admin-perm-title">{perm.label}</span>
                              <span className="admin-perm-desc">{perm.description}</span>
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  ) : null}

                  <div>
                    <label
                      htmlFor="admin-user-notes"
                      className="admin-detail-label"
                      style={{ marginBottom: 6 }}
                    >
                      Internal Admin Notes
                    </label>
                    <textarea
                      id="admin-user-notes"
                      className="admin-notes-textarea"
                      placeholder="Add governance notes, verification remarks, or restriction reason..."
                      value={editNotes}
                      onChange={(e) => setEditNotes(e.target.value)}
                    />
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 }}>
                    <Button
                      variant="primary"
                      size="sm"
                      disabled={isSavingAccess}
                      onClick={() => void handleSaveInspectorAccess()}
                    >
                      {isSavingAccess ? 'Saving...' : 'Save Access Control'}
                    </Button>

                    {inspectorData.user.id !== auth.user.id ? (
                      confirmDeleteUser ? (
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={busyUserId === inspectorData.user.id}
                          onClick={() => void handleDeleteUser(inspectorData.user)}
                        >
                          Confirm Delete Account
                        </Button>
                      ) : (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setConfirmDeleteUser(true)}
                        >
                          <Trash2 size={14} aria-hidden="true" />
                          <span>Delete Account</span>
                        </Button>
                      )
                    ) : null}
                  </div>
                </div>
              ) : null}

              <div className="admin-drawer-section">
                <h3 className="admin-drawer-section-title">
                  Tracked User Activity ({inspectorData.activities.length})
                </h3>
                {inspectorData.activities.length > 0 ? (
                  <div className="admin-timeline-list">
                    {inspectorData.activities.map((act) => (
                      <div key={act.id} className="admin-timeline-item">
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                          <span style={{ fontSize: 'var(--font-size-xs)', fontWeight: 700 }}>
                            {act.summary}
                          </span>
                          <span className="text-caption" style={{ fontSize: 11 }}>
                            {formatDateTime(act.createdAt)}
                          </span>
                        </div>
                        <span className="text-caption" style={{ fontSize: 11 }}>
                          {act.category} · {act.eventType} · {act.path}
                          {act.ipAddress ? ` · ${act.ipAddress}` : ''}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-caption" style={{ margin: 0 }}>
                    No tracked activities recorded for this user yet.
                  </p>
                )}
              </div>

              <div className="admin-drawer-section">
                <h3 className="admin-drawer-section-title">
                  Submitted Inquiries ({inspectorData.inquiries.length})
                </h3>
                {inspectorData.inquiries.length > 0 ? (
                  <div className="admin-timeline-list">
                    {inspectorData.inquiries.map((inq) => (
                      <div key={inq.id} className="admin-timeline-item">
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                          <span style={{ fontSize: 'var(--font-size-xs)', fontWeight: 700 }}>
                            {inq.serviceName}
                          </span>
                          <Badge tone="neutral">{inq.status}</Badge>
                        </div>
                        <p className="text-caption" style={{ margin: 0 }}>
                          {inq.message}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-caption" style={{ margin: 0 }}>
                    No inquiries submitted by this user yet.
                  </p>
                )}
              </div>
            </div>
          </aside>
        </div>
      ) : null}
    </section>
  );
}
