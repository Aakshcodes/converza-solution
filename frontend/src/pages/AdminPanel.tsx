import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Ban,
  BarChart3,
  Building2,
  CheckCircle2,
  Clock,
  Compass,
  Database,
  Download,
  Edit3,
  Eye,
  Globe,
  Inbox,
  KeyRound,
  Layers,
  LayoutDashboard,
  Mail,
  Monitor,
  Phone,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  ActivityAreaChart,
  HourlyVelocityChart,
  RankedBarChart,
  StatusDonutChart,
} from '../components/admin/AdminCharts';
import { DbStudioSection } from '../components/admin/DbStudioSection';
import { UserInspectorDrawer } from '../components/admin/UserInspectorDrawer';
import {
  downloadCsv,
  emailBadgeTone,
  formatDateTime,
  formatLastVisit,
  isOnlineRecently,
  statusBadgeTone,
  summarizeUserAgent,
} from '../components/admin/adminFormatters';
import { Badge } from '../components/ui/Badge';
import { Button, LinkButton } from '../components/ui/Button';
import {
  bulkAdminUsers,
  createAdminUser,
  deleteAdminInquiry,
  deleteAdminUser,
  fetchAdminActivity,
  fetchAdminAnalytics,
  fetchAdminInquiries,
  fetchAdminOverview,
  fetchAdminUserActivity,
  fetchAdminUsers,
  pruneAdminActivity,
  updateAdminInquiry,
  updateAdminInquiryStatus,
  updateAdminUserAccess,
  updateAdminUserProfile,
  updateAdminUserRole,
} from '../features/admin/adminApi';
import { getServiceBySlug, SERVICES } from '../content/services';
import { AuthRequestError } from '../features/auth/authApi';
import { useOptionalAuth } from '../features/auth/authContextState';
import type {
  ActivityCategory,
  AdminActivityEntry,
  AdminAnalyticsData,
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

type AdminSection = 'dashboard' | 'users' | 'inquiries' | 'activity' | 'database' | 'security';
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

const SECTION_META: Record<AdminSection, { title: string; subtitle: string }> = {
  dashboard: {
    title: 'Executive Dashboard & Analytics',
    subtitle: 'Live telemetry KPIs, 14-day traffic & conversion trends, and inquiry pipeline charts.',
  },
  users: {
    title: 'Users & Access Governance',
    subtitle: 'Create, edit, suspend, bulk-manage, and inspect every registered account and permission.',
  },
  inquiries: {
    title: 'Inquiries CRM Pipeline',
    subtitle: 'Review, edit, filter, qualify, and manage every client inquiry and email delivery state.',
  },
  activity: {
    title: 'Live Activity & Audit Stream',
    subtitle: 'Real-time user navigation, authentication alerts, and administrative audit events.',
  },
  database: {
    title: 'PostgreSQL Database Studio',
    subtitle: 'Inspect schemas, edit/insert/delete table rows directly, and run live SQL queries.',
  },
  security: {
    title: 'Security & System Health',
    subtitle: 'Failed login alerts, privileged admin roster, and database audit governance.',
  },
};

function activityCategoryTone(category: ActivityCategory) {
  switch (category) {
    case 'auth':
      return 'info' as const;
    case 'inquiry':
      return 'success' as const;
    case 'admin':
      return 'warn' as const;
    default:
      return 'neutral' as const;
  }
}

function resolveInquiryToolSummary(
  inq: Pick<AdminInquiryRecord, 'serviceSlug' | 'serviceName' | 'isGeneralGuidance' | 'sourcePath'>,
) {
  const pathMatch = inq.sourcePath.match(/^\/services\/([^/?#]+)/);
  const pageSlug = pathMatch?.[1] ?? null;
  const pageService = pageSlug ? getServiceBySlug(pageSlug) : undefined;
  const explicitService = inq.serviceSlug ? getServiceBySlug(inq.serviceSlug) : undefined;

  const toolLabel = explicitService
    ? explicitService.name
    : inq.isGeneralGuidance && pageService
      ? `${inq.serviceName} (from ${pageService.name})`
      : inq.serviceName;

  const slugLabel = inq.serviceSlug ?? (pageService ? `${pageService.slug} (page)` : 'general-guidance');

  const sourcePageLabel = pageService
    ? `${pageService.name} (${inq.sourcePath})`
    : inq.sourcePath === '/'
      ? 'Home (/)'
      : inq.sourcePath === '/services'
        ? 'Services Catalogue (/services)'
        : inq.sourcePath;

  return { toolLabel, slugLabel, sourcePageLabel, pageService };
}

export function AdminPanel() {
  const auth = useOptionalAuth();
  const isAdmin = auth?.user?.role === 'admin';

  useDocumentTitle(isAdmin ? 'Admin Console' : 'Page Not Found');

  const [section, setSection] = useState<AdminSection>('dashboard');
  const [liveRefresh, setLiveRefresh] = useState(false);

  const [overview, setOverview] = useState<AdminOverviewStats | null>(null);
  const [analytics, setAnalytics] = useState<AdminAnalyticsData | null>(null);
  const [users, setUsers] = useState<AdminUserRecord[]>([]);
  const [activities, setActivities] = useState<AdminActivityEntry[]>([]);
  const [inquiries, setInquiries] = useState<AdminInquiryRecord[]>([]);

  const [isLoadingData, setIsLoadingData] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  const [userSearch, setUserSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);

  const [activitySearch, setActivitySearch] = useState('');
  const [activityFilter, setActivityFilter] = useState<ActivityFilter>('all');

  const [inquirySearch, setInquirySearch] = useState('');
  const [inquiryFilter, setInquiryFilter] = useState<InquiryFilter>('all');

  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [busyInquiryId, setBusyInquiryId] = useState<string | null>(null);
  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState<string | null>(null);
  const [confirmDeleteInquiryId, setConfirmDeleteInquiryId] = useState<string | null>(null);

  // User Inspector Drawer
  const [inspectorData, setInspectorData] = useState<UserInspectorData | null>(null);
  const [isLoadingInspector, setIsLoadingInspector] = useState(false);

  // Create User Modal
  const [createUserOpen, setCreateUserOpen] = useState(false);
  const [newUserDraft, setNewUserDraft] = useState({
    fullName: '',
    workEmail: '',
    companyName: '',
    phoneNumber: '',
    jobTitle: '',
    password: '',
    role: 'user' as UserRole,
  });
  const [isCreatingUser, setIsCreatingUser] = useState(false);

  // Edit Inquiry Modal
  const [editingInquiry, setEditingInquiry] = useState<AdminInquiryRecord | null>(null);
  const [inquiryDraft, setInquiryDraft] = useState({
    companyName: '',
    workEmail: '',
    contactNumber: '',
    serviceName: '',
    status: 'received' as AdminInquiryStatus,
    message: '',
  });
  const [isSavingInquiry, setIsSavingInquiry] = useState(false);

  const canManageUsers = isAdmin || auth?.user?.permissions?.canManageUsers !== false;
  const canManageInquiries = isAdmin || auth?.user?.permissions?.canManageInquiries !== false;
  const canViewLogs = isAdmin || auth?.user?.permissions?.canViewActivityLogs !== false;
  const canExport = isAdmin || auth?.user?.permissions?.canExportData !== false;

  const loadAdminData = useCallback(async () => {
    if (!isAdmin) return;
    setIsLoadingData(true);
    setErrorMsg(null);
    try {
      const [overviewRes, analyticsRes, usersRes, inquiriesRes, activityRes] = await Promise.all([
        fetchAdminOverview().catch(() => null),
        fetchAdminAnalytics(14).catch(() => null),
        fetchAdminUsers(),
        canManageInquiries ? fetchAdminInquiries() : Promise.resolve({ items: [], count: 0 }),
        canViewLogs
          ? fetchAdminActivity({ limit: 150 })
          : Promise.resolve({ items: [], count: 0 }),
      ]);
      if (overviewRes?.overview) setOverview(overviewRes.overview);
      if (analyticsRes?.analytics) setAnalytics(analyticsRes.analytics);
      setUsers(usersRes.users);
      setInquiries(inquiriesRes.items);
      setActivities(activityRes.items);
    } catch (error) {
      setErrorMsg(
        error instanceof AuthRequestError
          ? error.message
          : 'Unable to load admin records right now.',
      );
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
    if (!inspectorData && !createUserOpen && !editingInquiry) return;
    const release = acquireBodyScrollLock();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setInspectorData(null);
        setCreateUserOpen(false);
        setEditingInquiry(null);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      release();
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [inspectorData, createUserOpen, editingInquiry]);

  const openUserInspector = async (userId: string) => {
    if (!canViewLogs) {
      setErrorMsg('You do not have permission to view user activity timelines.');
      return;
    }
    setIsLoadingInspector(true);
    setErrorMsg(null);
    try {
      const data = await fetchAdminUserActivity(userId);
      setInspectorData(data);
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
        (item.serviceSlug ?? '').toLowerCase().includes(q) ||
        item.sourcePath.toLowerCase().includes(q) ||
        item.message.toLowerCase().includes(q)
      );
    });
  }, [inquiries, inquirySearch, inquiryFilter]);

  const securityAlerts = useMemo(
    () =>
      activities.filter(
        (a) =>
          a.eventType === 'login_failed' ||
          a.eventType === 'login_blocked' ||
          a.category === 'admin',
      ),
    [activities],
  );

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

  const inquiryStatusChartItems = useMemo(() => {
    if (analytics?.inquiriesByStatus?.length) {
      return analytics.inquiriesByStatus.map((s) => ({ label: s.status, count: s.count }));
    }
    const counts = new Map<string, number>();
    for (const i of inquiries) {
      counts.set(i.status, (counts.get(i.status) ?? 0) + 1);
    }
    return Array.from(counts.entries()).map(([label, count]) => ({ label, count }));
  }, [analytics, inquiries]);

  const userDistributionItems = useMemo(
    () => [
      { label: 'Active Users', count: users.filter((u) => u.role === 'user' && u.status !== 'suspended').length, color: '#38bdf8' },
      { label: 'Admins', count: users.filter((u) => u.role === 'admin').length, color: '#818cf8' },
      { label: 'Suspended', count: users.filter((u) => u.status === 'suspended').length, color: '#f87171' },
    ],
    [users],
  );

  const serviceDemandItems = useMemo(() => {
    if (analytics?.inquiriesByService?.length) {
      return analytics.inquiriesByService.map((s) => ({ label: s.serviceName, count: s.count }));
    }
    const counts = new Map<string, number>();
    for (const i of inquiries) {
      counts.set(i.serviceName, (counts.get(i.serviceName) ?? 0) + 1);
    }
    return Array.from(counts.entries()).map(([label, count]) => ({ label, count }));
  }, [analytics, inquiries]);

  const topRouteItems = useMemo(() => {
    const raw = analytics?.topPaths?.length ? analytics.topPaths : overview?.topPaths ?? [];
    return raw.map((r) => ({ label: r.path, count: r.hits }));
  }, [analytics, overview]);

  if (auth?.isLoading) {
    return (
      <section className="section-block" aria-busy="true">
        <div className="container">
          <div className="surface-card" style={{ padding: 'var(--space-8)', minHeight: 220 }} />
        </div>
      </section>
    );
  }

  // Stealth guard: non-admins and guests see standard 404 page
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
      setConfirmDeleteUserId(null);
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
      setConfirmDeleteUserId(null);
    }
  };

  const handleSaveInspectorAccess = async (payload: {
    status: UserStatus;
    permissions: UserPermissions;
    adminNotes: string;
  }) => {
    if (!inspectorData) return;
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const res = await updateAdminUserAccess(inspectorData.user.id, payload);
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
      setInspectorData((prev) =>
        prev ? { ...prev, user: { ...prev.user, ...res.user } } : null,
      );
      setNoticeMsg(`Saved access control settings for ${res.user.workEmail}.`);
    } catch (error) {
      setErrorMsg(
        error instanceof AuthRequestError
          ? error.message
          : 'Unable to save access control settings.',
      );
    }
  };

  const handleSaveInspectorProfile = async (payload: {
    fullName: string;
    workEmail: string;
    companyName: string;
    phoneNumber: string;
    jobTitle: string;
    newPassword?: string;
  }) => {
    if (!inspectorData) return;
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const res = await updateAdminUserProfile(inspectorData.user.id, payload);
      setUsers((prev) =>
        prev.map((u) => (u.id === res.user.id ? { ...u, ...res.user } : u)),
      );
      setInspectorData((prev) =>
        prev ? { ...prev, user: { ...prev.user, ...res.user } } : null,
      );
      setNoticeMsg(`Updated profile for ${res.user.workEmail}.`);
    } catch (error) {
      setErrorMsg(
        error instanceof AuthRequestError ? error.message : 'Unable to update user profile.',
      );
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
      if (inspectorData?.user.id === targetUser.id) setInspectorData(null);
      setNoticeMsg(`Removed user account ${targetUser.workEmail}.`);
    } catch (error) {
      setErrorMsg(
        error instanceof AuthRequestError ? error.message : 'Unable to delete user right now.',
      );
    } finally {
      setBusyUserId(null);
      setConfirmDeleteUserId(null);
    }
  };

  const handleBulkAction = async (
    action: 'activate' | 'suspend' | 'make_admin' | 'revoke_admin',
  ) => {
    if (selectedUserIds.length === 0) return;
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const res = await bulkAdminUsers(selectedUserIds, action);
      setSelectedUserIds([]);
      setNoticeMsg(`Bulk action "${action}" applied to ${res.updatedCount} user(s).`);
      void loadAdminData();
    } catch (error) {
      setErrorMsg(
        error instanceof AuthRequestError ? error.message : 'Bulk action failed.',
      );
    }
  };

  const handleCreateUserSubmit = async () => {
    if (isCreatingUser) return;
    setIsCreatingUser(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const res = await createAdminUser(newUserDraft);
      setCreateUserOpen(false);
      setNewUserDraft({
        fullName: '',
        workEmail: '',
        companyName: '',
        phoneNumber: '',
        jobTitle: '',
        password: '',
        role: 'user',
      });
      setNoticeMsg(`Created ${res.user.role} account for ${res.user.workEmail}.`);
      void loadAdminData();
    } catch (error) {
      setErrorMsg(
        error instanceof AuthRequestError ? error.message : 'Unable to create user.',
      );
    } finally {
      setIsCreatingUser(false);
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

  const handleSaveInquiryModal = async () => {
    if (!editingInquiry || isSavingInquiry) return;
    setIsSavingInquiry(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const res = await updateAdminInquiry(editingInquiry.id, inquiryDraft);
      setInquiries((prev) =>
        prev.map((item) => (item.id === editingInquiry.id ? res.inquiry : item)),
      );
      setEditingInquiry(null);
      setNoticeMsg(`Updated inquiry ${res.inquiry.id.slice(0, 12)}.`);
    } catch (error) {
      setErrorMsg(
        error instanceof AuthRequestError ? error.message : 'Unable to save inquiry edits.',
      );
    } finally {
      setIsSavingInquiry(false);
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

  const handlePruneLogs = async () => {
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const res = await pruneAdminActivity(30);
      setNoticeMsg(`Pruned ${res.deletedCount} activity log(s) older than 30 days.`);
      void loadAdminData();
    } catch (error) {
      setErrorMsg(
        error instanceof AuthRequestError ? error.message : 'Unable to prune logs.',
      );
    }
  };

  const handleExportActiveSection = () => {
    if (section === 'users') {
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

    if (section === 'activity' || section === 'security') {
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
      [
        'ID',
        'Tool / Service',
        'Service Slug',
        'General Guidance',
        'Source Page',
        'Company',
        'Work Email',
        'Contact',
        'Status',
        'Email Status',
        'Email Error',
        'Created At',
        'Message',
      ],
      filteredInquiries.map((i) => [
        i.id,
        i.serviceName,
        i.serviceSlug ?? '',
        i.isGeneralGuidance ? 'Yes' : 'No',
        i.sourcePath,
        i.companyName,
        i.workEmail,
        i.contactNumber,
        i.status,
        i.emailStatus,
        i.emailError ?? '',
        i.createdAt,
        i.message,
      ]),
    );
  };

  const activeSectionMeta = SECTION_META[section];

  return (
    <section className="admin-page" aria-labelledby="admin-console-heading">
      <div className="container">
        <div className="admin-shell-grid">
          {/* Left Sticky Command Sidebar */}
          <aside className="surface-card admin-sidebar" aria-label="Admin console navigation">
            <div className="admin-sidebar-brand">
              <Badge tone="info">
                <ShieldCheck size={12} aria-hidden="true" />
                <span>Admin Command</span>
              </Badge>
              <span className="text-caption" style={{ overflowWrap: 'anywhere' }}>
                {auth.user.fullName}
              </span>
            </div>

            <nav className="admin-nav-groups" aria-label="Admin sections">
              <div className="admin-nav-group">
                <span className="admin-nav-group-label">Analytics &amp; Ops</span>
                <button
                  type="button"
                  className={`admin-nav-item ${section === 'dashboard' ? 'is-active' : ''}`}
                  onClick={() => setSection('dashboard')}
                >
                  <span className="admin-nav-item-left">
                    <LayoutDashboard size={15} aria-hidden="true" />
                    <span>Dashboard &amp; Graphs</span>
                  </span>
                </button>
                <button
                  type="button"
                  className={`admin-nav-item ${section === 'activity' ? 'is-active' : ''}`}
                  onClick={() => setSection('activity')}
                >
                  <span className="admin-nav-item-left">
                    <Activity size={15} aria-hidden="true" />
                    <span>Live Activity</span>
                  </span>
                  <span className="admin-nav-count">{activities.length}</span>
                </button>
              </div>

              <div className="admin-nav-group">
                <span className="admin-nav-group-label">CRM &amp; Access</span>
                <button
                  type="button"
                  className={`admin-nav-item ${section === 'users' ? 'is-active' : ''}`}
                  onClick={() => setSection('users')}
                >
                  <span className="admin-nav-item-left">
                    <Users size={15} aria-hidden="true" />
                    <span>Users &amp; Access</span>
                  </span>
                  <span className="admin-nav-count">{users.length}</span>
                </button>
                <button
                  type="button"
                  className={`admin-nav-item ${section === 'inquiries' ? 'is-active' : ''}`}
                  onClick={() => setSection('inquiries')}
                >
                  <span className="admin-nav-item-left">
                    <Inbox size={15} aria-hidden="true" />
                    <span>Inquiries CRM</span>
                  </span>
                  <span className="admin-nav-count">{inquiries.length}</span>
                </button>
              </div>

              <div className="admin-nav-group">
                <span className="admin-nav-group-label">Database &amp; Security</span>
                <button
                  type="button"
                  className={`admin-nav-item ${section === 'database' ? 'is-active' : ''}`}
                  onClick={() => setSection('database')}
                >
                  <span className="admin-nav-item-left">
                    <Database size={15} aria-hidden="true" />
                    <span>Database Studio</span>
                  </span>
                </button>
                <button
                  type="button"
                  className={`admin-nav-item ${section === 'security' ? 'is-active' : ''}`}
                  onClick={() => setSection('security')}
                >
                  <span className="admin-nav-item-left">
                    <ShieldAlert size={15} aria-hidden="true" />
                    <span>System &amp; Security</span>
                  </span>
                  <span className="admin-nav-count">{overview?.failedLogins24h ?? 0}</span>
                </button>
              </div>
            </nav>
          </aside>

          {/* Main Workspace Area */}
          <div className="admin-workspace-main">
            {/* Top Command Bar */}
            <div className="surface-card admin-header-card">
              <div className="admin-header-meta">
                <h1 id="admin-console-heading" className="heading-section">
                  {activeSectionMeta.title}
                </h1>
                <p className="text-caption" style={{ margin: 0 }}>
                  {activeSectionMeta.subtitle}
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
                  <span>{isLoadingData ? 'Syncing...' : 'Refresh'}</span>
                </Button>

                {canExport && section !== 'database' ? (
                  <Button variant="secondary" size="sm" onClick={handleExportActiveSection}>
                    <Download size={14} aria-hidden="true" />
                    <span>Export CSV</span>
                  </Button>
                ) : null}

                <LinkButton to="/login" variant="ghost" size="sm">
                  Portal
                </LinkButton>
              </div>
            </div>

            {errorMsg ? (
              <div className="admin-banner admin-banner--error" role="alert">
                <span>{errorMsg}</span>
                <button
                  type="button"
                  className="db-icon-btn"
                  aria-label="Dismiss error"
                  onClick={() => setErrorMsg(null)}
                >
                  <X size={13} aria-hidden="true" />
                </button>
              </div>
            ) : null}

            {noticeMsg ? (
              <div className="admin-banner admin-banner--success" role="status">
                <span>{noticeMsg}</span>
                <button
                  type="button"
                  className="db-icon-btn"
                  aria-label="Dismiss notice"
                  onClick={() => setNoticeMsg(null)}
                >
                  <X size={13} aria-hidden="true" />
                </button>
              </div>
            ) : null}

            {/* SECTION 1: EXECUTIVE DASHBOARD & GRAPHS */}
            {section === 'dashboard' ? (
              <>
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
                    <span className="admin-kpi-sub">Active last 5m</span>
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

                <div className="admin-charts-grid">
                  <article className="surface-card admin-chart-card admin-chart-card--wide">
                    <div className="admin-chart-card-head">
                      <h2 className="admin-chart-title">
                        <BarChart3 size={15} style={{ display: 'inline', marginRight: 6 }} aria-hidden="true" />
                        14-Day Traffic, Inquiries &amp; User Activity
                      </h2>
                      <Badge tone="neutral">PostgreSQL Live Series</Badge>
                    </div>
                    <ActivityAreaChart series={analytics?.dailySeries ?? []} />
                  </article>

                  <article className="surface-card admin-chart-card">
                    <div className="admin-chart-card-head">
                      <h2 className="admin-chart-title">Inquiries Pipeline Funnel</h2>
                      <Badge tone="info">{inquiries.length} total</Badge>
                    </div>
                    <StatusDonutChart title="Inquiries by status" items={inquiryStatusChartItems} />
                  </article>

                  <article className="surface-card admin-chart-card">
                    <div className="admin-chart-card-head">
                      <h2 className="admin-chart-title">User Access &amp; Role Split</h2>
                      <Badge tone="neutral">{users.length} accounts</Badge>
                    </div>
                    <StatusDonutChart title="Users distribution" items={userDistributionItems} />
                  </article>

                  <article className="surface-card admin-chart-card">
                    <div className="admin-chart-card-head">
                      <h2 className="admin-chart-title">Top Visited Routes (7d)</h2>
                    </div>
                    <RankedBarChart items={topRouteItems} unit="views" />
                  </article>

                  <article className="surface-card admin-chart-card">
                    <div className="admin-chart-card-head">
                      <h2 className="admin-chart-title">Service Demand Breakdown</h2>
                    </div>
                    <RankedBarChart items={serviceDemandItems} unit="inquiries" />
                  </article>

                  <article className="surface-card admin-chart-card admin-chart-card--wide">
                    <HourlyVelocityChart series={analytics?.hourlySeries24h ?? []} />
                  </article>

                  <article className="surface-card admin-chart-card admin-chart-card--wide">
                    <div className="admin-chart-card-head">
                      <h2 className="admin-chart-title">Recent Inquiries &amp; Tool Routing</h2>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setSection('inquiries')}
                      >
                        Open Inquiries CRM ({inquiries.length})
                      </Button>
                    </div>
                    {inquiries.length > 0 ? (
                      <div className="admin-timeline-list">
                        {inquiries.slice(0, 6).map((inq) => {
                          const toolInfo = resolveInquiryToolSummary(inq);
                          return (
                            <div key={inq.id} className="admin-timeline-item">
                              <div
                                style={{
                                  display: 'flex',
                                  justifyContent: 'space-between',
                                  alignItems: 'center',
                                  gap: 8,
                                  flexWrap: 'wrap',
                                }}
                              >
                                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                                  <strong>{inq.companyName}</strong>
                                  <Badge tone="info">{toolInfo.toolLabel}</Badge>
                                  <Badge tone={statusBadgeTone(inq.status)}>{inq.status}</Badge>
                                  <Badge tone={emailBadgeTone(inq.emailStatus)}>
                                    Email: {inq.emailStatus}
                                  </Badge>
                                </div>
                                <span className="text-caption">{formatDateTime(inq.createdAt)}</span>
                              </div>
                              <div className="text-caption">
                                {inq.workEmail} · {inq.contactNumber} · Raised on{' '}
                                {toolInfo.sourcePageLabel}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-caption" style={{ margin: 0 }}>
                        No inquiries captured yet.
                      </p>
                    )}
                  </article>
                </div>
              </>
            ) : null}

            {/* SECTION 2: USERS & ACCESS CONTROL */}
            {section === 'users' ? (
              <>
                <div className="admin-toolbar">
                  <div className="admin-filters-row" style={{ flex: 1 }}>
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

                  {canManageUsers ? (
                    <Button variant="primary" size="sm" onClick={() => setCreateUserOpen(true)}>
                      <UserPlus size={14} aria-hidden="true" />
                      <span>Create User</span>
                    </Button>
                  ) : null}
                </div>

                {selectedUserIds.length > 0 && canManageUsers ? (
                  <div className="surface-card admin-bulk-bar">
                    <span className="text-caption">
                      <strong>{selectedUserIds.length}</strong> user(s) selected
                    </span>
                    <div className="admin-user-btn-group">
                      <Button variant="secondary" size="sm" onClick={() => void handleBulkAction('activate')}>
                        Activate Selected
                      </Button>
                      <Button variant="secondary" size="sm" onClick={() => void handleBulkAction('suspend')}>
                        Suspend Selected
                      </Button>
                      <Button variant="secondary" size="sm" onClick={() => void handleBulkAction('make_admin')}>
                        Make Admin
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => setSelectedUserIds([])}>
                        Clear
                      </Button>
                    </div>
                  </div>
                ) : null}

                {filteredUsers.length > 0 ? (
                  <div className="admin-users-grid">
                    {filteredUsers.map((u) => {
                      const isSelf = u.id === auth.user?.id;
                      const online = isOnlineRecently(u.lastVisitAt ?? u.lastLoginAt);
                      const isSuspended = u.status === 'suspended';
                      const isChecked = selectedUserIds.includes(u.id);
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
                              {!isSelf && canManageUsers ? (
                                <input
                                  type="checkbox"
                                  className="admin-user-checkbox"
                                  aria-label={`Select ${u.fullName}`}
                                  checked={isChecked}
                                  onChange={(e) =>
                                    setSelectedUserIds((prev) =>
                                      e.target.checked
                                        ? [...prev, u.id]
                                        : prev.filter((id) => id !== u.id),
                                    )
                                  }
                                />
                              ) : null}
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
                              <span>Inspect &amp; Edit</span>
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

                                {confirmDeleteUserId === u.id ? (
                                  <Button
                                    variant="secondary"
                                    size="sm"
                                    disabled={busyUserId === u.id}
                                    onClick={() => void handleDeleteUser(u)}
                                  >
                                    Confirm Delete
                                  </Button>
                                ) : (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    aria-label={`Delete user ${u.workEmail}`}
                                    disabled={busyUserId === u.id}
                                    onClick={() => setConfirmDeleteUserId(u.id)}
                                  >
                                    <Trash2 size={14} aria-hidden="true" />
                                    <span>Delete</span>
                                  </Button>
                                )}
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
                )}
              </>
            ) : null}

            {/* SECTION 3: INQUIRIES CRM */}
            {section === 'inquiries' ? (
              <>
                <div className="admin-toolbar">
                  <div className="admin-filters-row" style={{ flex: 1 }}>
                    <div className="admin-search-wrap">
                      <Search size={14} className="admin-search-icon" aria-hidden="true" />
                      <input
                        type="search"
                        className="admin-search-input"
                        placeholder="Search company, email, phone, service, message..."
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
                </div>

                {filteredInquiries.length > 0 ? (
                  <div className="admin-inquiries-list">
                    {filteredInquiries.map((inq) => {
                      const toolInfo = resolveInquiryToolSummary(inq);
                      return (
                      <article key={inq.id} className="surface-card admin-inquiry-card">
                        <div className="admin-inquiry-head">
                          <div className="admin-inquiry-title-group">
                            <div className="admin-inquiry-badges">
                              <Badge tone={statusBadgeTone(inq.status)}>{inq.status}</Badge>
                              <Badge tone="info">{toolInfo.toolLabel}</Badge>
                              {inq.isGeneralGuidance ? (
                                <Badge tone="neutral">General guidance</Badge>
                              ) : null}
                              <Badge tone={emailBadgeTone(inq.emailStatus)}>
                                Email: {inq.emailStatus}
                              </Badge>
                            </div>
                            <span className="admin-inquiry-id">
                              Ref: {inq.id} · Slug: {toolInfo.slugLabel}
                              {inq.serviceSlug || toolInfo.pageService ? (
                                <>
                                  {' '}
                                  ·{' '}
                                  <Link
                                    to={`/services/${inq.serviceSlug ?? toolInfo.pageService?.slug}`}
                                    style={{ textDecoration: 'underline' }}
                                  >
                                    View tool page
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
                              <>
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  onClick={() => {
                                    setEditingInquiry(inq);
                                    setInquiryDraft({
                                      companyName: inq.companyName,
                                      workEmail: inq.workEmail,
                                      contactNumber: inq.contactNumber,
                                      serviceName: inq.serviceName,
                                      status: inq.status,
                                      message: inq.message,
                                    });
                                  }}
                                >
                                  <Edit3 size={13} aria-hidden="true" />
                                  <span>Edit</span>
                                </Button>

                                {confirmDeleteInquiryId === inq.id ? (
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
                                )}
                              </>
                            ) : null}
                          </div>
                        </div>

                        <div className="admin-inquiry-meta-grid">
                          <div className="admin-detail-item">
                            <span className="admin-detail-label">
                              <Layers size={11} aria-hidden="true" />
                              <span>Tool / Service</span>
                            </span>
                            <span className="admin-detail-value">{toolInfo.toolLabel}</span>
                          </div>

                          <div className="admin-detail-item">
                            <span className="admin-detail-label">
                              <Compass size={11} aria-hidden="true" />
                              <span>Raised From Page</span>
                            </span>
                            <span className="admin-detail-value">{toolInfo.sourcePageLabel}</span>
                          </div>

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
                            <span className="admin-detail-value">
                              {formatDateTime(inq.createdAt)}
                            </span>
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
                      );
                    })}
                  </div>
                ) : (
                  <div className="surface-card admin-empty-card">
                    {isLoadingData ? 'Loading inquiries...' : 'No inquiries match the current filter.'}
                  </div>
                )}
              </>
            ) : null}

            {/* SECTION 4: LIVE ACTIVITY & AUDIT STREAM */}
            {section === 'activity' ? (
              <>
                <div className="admin-toolbar">
                  <div className="admin-filters-row" style={{ flex: 1 }}>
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

                  {canManageUsers ? (
                    <Button variant="secondary" size="sm" onClick={() => void handlePruneLogs()}>
                      <Trash2 size={13} aria-hidden="true" />
                      <span>Prune &gt;30d</span>
                    </Button>
                  ) : null}
                </div>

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
              </>
            ) : null}

            {/* SECTION 5: DATABASE STUDIO */}
            {section === 'database' ? (
              canManageUsers ? (
                <DbStudioSection
                  onNotify={(msg) => setNoticeMsg(msg)}
                  onError={(msg) => setErrorMsg(msg)}
                  onMutated={() => void loadAdminData()}
                />
              ) : (
                <div className="surface-card admin-empty-card">
                  Database Studio requires the &ldquo;Manage Users &amp; Roles&rdquo; permission.
                </div>
              )
            ) : null}

            {/* SECTION 6: SYSTEM & SECURITY */}
            {section === 'security' ? (
              <div className="admin-charts-grid">
                <article className="surface-card admin-chart-card">
                  <div className="admin-chart-card-head">
                    <h2 className="admin-chart-title">Email Delivery Health</h2>
                    <Badge tone="neutral">{inquiries.length} inquiries</Badge>
                  </div>
                  <StatusDonutChart
                    title="Email delivery status"
                    items={(analytics?.emailHealth ?? []).map((e) => ({
                      label: e.status,
                      count: e.count,
                      color:
                        e.status === 'sent'
                          ? '#34d399'
                          : e.status === 'failed'
                            ? '#f87171'
                            : '#fbbf24',
                    }))}
                  />
                </article>

                <article className="surface-card admin-chart-card">
                  <div className="admin-chart-card-head">
                    <h2 className="admin-chart-title">Privileged Admin Roster ({adminCount})</h2>
                    <Badge tone="info">DB Verified</Badge>
                  </div>
                  <div className="admin-timeline-list">
                    {users
                      .filter((u) => u.role === 'admin')
                      .map((adm) => (
                        <div key={adm.id} className="admin-timeline-item">
                          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                            <strong style={{ fontSize: 'var(--font-size-xs)' }}>
                              {adm.fullName} ({adm.workEmail})
                            </strong>
                            <Badge tone={adm.status === 'suspended' ? 'error' : 'success'}>
                              {adm.status}
                            </Badge>
                          </div>
                          <span className="text-caption" style={{ fontSize: 11 }}>
                            Last visit: {formatLastVisit(adm.lastVisitAt)} · IP: {adm.lastIp ?? 'local'}
                          </span>
                        </div>
                      ))}
                  </div>
                </article>

                <article className="surface-card admin-chart-card admin-chart-card--wide">
                  <div className="admin-chart-card-head">
                    <h2 className="admin-chart-title">
                      Recent Security Alerts &amp; Admin Audit Trail ({securityAlerts.length})
                    </h2>
                  </div>
                  {securityAlerts.length > 0 ? (
                    <div className="admin-timeline-list">
                      {securityAlerts.slice(0, 25).map((ev) => (
                        <div key={ev.id} className="admin-timeline-item">
                          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                              <Badge
                                tone={
                                  ev.eventType === 'login_failed' || ev.eventType === 'login_blocked'
                                    ? 'error'
                                    : 'warn'
                                }
                              >
                                {ev.eventType}
                              </Badge>
                              <strong style={{ fontSize: 'var(--font-size-xs)' }}>{ev.summary}</strong>
                            </div>
                            <span className="text-caption" style={{ fontSize: 11 }}>
                              {formatDateTime(ev.createdAt)}
                            </span>
                          </div>
                          <span className="text-caption" style={{ fontSize: 11 }}>
                            Actor: {ev.actorEmail ?? 'Anonymous'} · IP: {ev.ipAddress ?? 'local'} ·{' '}
                            {summarizeUserAgent(ev.userAgent)}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-caption" style={{ margin: 0 }}>
                      No failed logins or security alerts recorded yet.
                    </p>
                  )}
                </article>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {/* User Inspector, Profile Editor & Access Control Drawer */}
      {inspectorData ? (
        <UserInspectorDrawer
          data={inspectorData}
          currentAdminId={auth.user.id}
          canManageUsers={canManageUsers}
          busyUserId={busyUserId}
          onClose={() => setInspectorData(null)}
          onToggleRole={handleToggleRole}
          onSaveAccess={handleSaveInspectorAccess}
          onSaveProfile={handleSaveInspectorProfile}
          onDeleteUser={handleDeleteUser}
        />
      ) : null}

      {/* Create New User Modal */}
      {createUserOpen ? (
        <div
          className="admin-drawer-backdrop"
          style={{ justifyContent: 'center', alignItems: 'center', padding: 16 }}
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCreateUserOpen(false);
          }}
        >
          <div
            className="surface-card admin-modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-user-modal-title"
          >
            <div className="admin-drawer-header">
              <div>
                <Badge tone="info">User Provisioning</Badge>
                <h2 id="create-user-modal-title" className="heading-card" style={{ marginTop: 6 }}>
                  Create New Account
                </h2>
              </div>
              <button
                type="button"
                className="mobile-nav-close"
                aria-label="Close create user dialog"
                onClick={() => setCreateUserOpen(false)}
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <div className="admin-modal-body">
              <div className="admin-profile-form-grid">
                <div className="field-group">
                  <label htmlFor="cu-name" className="admin-detail-label">
                    Full Name
                  </label>
                  <input
                    id="cu-name"
                    type="text"
                    className="admin-compact-input"
                    value={newUserDraft.fullName}
                    onChange={(e) => setNewUserDraft((p) => ({ ...p, fullName: e.target.value }))}
                  />
                </div>
                <div className="field-group">
                  <label htmlFor="cu-email" className="admin-detail-label">
                    Work Email
                  </label>
                  <input
                    id="cu-email"
                    type="email"
                    className="admin-compact-input"
                    value={newUserDraft.workEmail}
                    onChange={(e) => setNewUserDraft((p) => ({ ...p, workEmail: e.target.value }))}
                  />
                </div>
                <div className="field-group">
                  <label htmlFor="cu-company" className="admin-detail-label">
                    Company
                  </label>
                  <input
                    id="cu-company"
                    type="text"
                    className="admin-compact-input"
                    value={newUserDraft.companyName}
                    onChange={(e) => setNewUserDraft((p) => ({ ...p, companyName: e.target.value }))}
                  />
                </div>
                <div className="field-group">
                  <label htmlFor="cu-phone" className="admin-detail-label">
                    Phone / Contact
                  </label>
                  <input
                    id="cu-phone"
                    type="text"
                    className="admin-compact-input"
                    value={newUserDraft.phoneNumber}
                    onChange={(e) => setNewUserDraft((p) => ({ ...p, phoneNumber: e.target.value }))}
                  />
                </div>
                <div className="field-group">
                  <label htmlFor="cu-title" className="admin-detail-label">
                    Job Title
                  </label>
                  <input
                    id="cu-title"
                    type="text"
                    className="admin-compact-input"
                    value={newUserDraft.jobTitle}
                    onChange={(e) => setNewUserDraft((p) => ({ ...p, jobTitle: e.target.value }))}
                  />
                </div>
                <div className="field-group">
                  <label htmlFor="cu-role" className="admin-detail-label">
                    Role
                  </label>
                  <select
                    id="cu-role"
                    className="admin-compact-input"
                    value={newUserDraft.role}
                    onChange={(e) =>
                      setNewUserDraft((p) => ({ ...p, role: e.target.value as UserRole }))
                    }
                  >
                    <option value="user">User</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
              </div>

              <div className="field-group">
                <label htmlFor="cu-pass" className="admin-detail-label">
                  Initial Password (8+ chars, letter + number)
                </label>
                <input
                  id="cu-pass"
                  type="password"
                  className="admin-compact-input"
                  value={newUserDraft.password}
                  onChange={(e) => setNewUserDraft((p) => ({ ...p, password: e.target.value }))}
                />
              </div>
            </div>

            <div className="admin-modal-footer">
              <Button variant="secondary" size="sm" onClick={() => setCreateUserOpen(false)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                disabled={isCreatingUser}
                onClick={() => void handleCreateUserSubmit()}
              >
                {isCreatingUser ? 'Creating...' : 'Create Account'}
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Edit Inquiry Modal */}
      {editingInquiry ? (
        <div
          className="admin-drawer-backdrop"
          style={{ justifyContent: 'center', alignItems: 'center', padding: 16 }}
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingInquiry(null);
          }}
        >
          <div
            className="surface-card admin-modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-inq-modal-title"
          >
            <div className="admin-drawer-header">
              <div>
                <Badge tone="info">{editingInquiry.id.slice(0, 14)}</Badge>
                <h2 id="edit-inq-modal-title" className="heading-card" style={{ marginTop: 6 }}>
                  Edit Inquiry Record
                </h2>
              </div>
              <button
                type="button"
                className="mobile-nav-close"
                aria-label="Close edit inquiry dialog"
                onClick={() => setEditingInquiry(null)}
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <div className="admin-modal-body">
              <div className="admin-profile-form-grid">
                <div className="field-group">
                  <label htmlFor="ei-company" className="admin-detail-label">
                    Company
                  </label>
                  <input
                    id="ei-company"
                    type="text"
                    className="admin-compact-input"
                    value={inquiryDraft.companyName}
                    onChange={(e) => setInquiryDraft((p) => ({ ...p, companyName: e.target.value }))}
                  />
                </div>
                <div className="field-group">
                  <label htmlFor="ei-email" className="admin-detail-label">
                    Work Email
                  </label>
                  <input
                    id="ei-email"
                    type="email"
                    className="admin-compact-input"
                    value={inquiryDraft.workEmail}
                    onChange={(e) => setInquiryDraft((p) => ({ ...p, workEmail: e.target.value }))}
                  />
                </div>
                <div className="field-group">
                  <label htmlFor="ei-phone" className="admin-detail-label">
                    Contact Number
                  </label>
                  <input
                    id="ei-phone"
                    type="text"
                    className="admin-compact-input"
                    value={inquiryDraft.contactNumber}
                    onChange={(e) => setInquiryDraft((p) => ({ ...p, contactNumber: e.target.value }))}
                  />
                </div>
                <div className="field-group">
                  <label htmlFor="ei-status" className="admin-detail-label">
                    Status
                  </label>
                  <select
                    id="ei-status"
                    className="admin-compact-input"
                    value={inquiryDraft.status}
                    onChange={(e) =>
                      setInquiryDraft((p) => ({
                        ...p,
                        status: e.target.value as AdminInquiryStatus,
                      }))
                    }
                  >
                    {INQUIRY_STATUS_OPTIONS.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field-group">
                  <label htmlFor="ei-service" className="admin-detail-label">
                    Tool / Service
                  </label>
                  <select
                    id="ei-service"
                    className="admin-compact-input"
                    value={inquiryDraft.serviceName}
                    onChange={(e) =>
                      setInquiryDraft((p) => ({
                        ...p,
                        serviceName: e.target.value,
                      }))
                    }
                  >
                    <option value="Help me choose">Help me choose</option>
                    {SERVICES.map((svc) => (
                      <option key={svc.slug} value={svc.name}>
                        {svc.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="field-group">
                <label htmlFor="ei-message" className="admin-detail-label">
                  Message
                </label>
                <textarea
                  id="ei-message"
                  className="admin-notes-textarea"
                  value={inquiryDraft.message}
                  onChange={(e) => setInquiryDraft((p) => ({ ...p, message: e.target.value }))}
                />
              </div>
            </div>

            <div className="admin-modal-footer">
              <Button variant="secondary" size="sm" onClick={() => setEditingInquiry(null)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                disabled={isSavingInquiry}
                onClick={() => void handleSaveInquiryModal()}
              >
                {isSavingInquiry ? 'Saving...' : 'Save Inquiry'}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
