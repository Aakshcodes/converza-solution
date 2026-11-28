import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Layout } from '../components/layout/Layout';
import { AuthProvider } from '../features/auth/AuthContext';
import type {
  AdminActivityEntry,
  AdminAnalyticsData,
  AdminInquiryRecord,
  AdminOverviewStats,
  AdminUserRecord,
  AuthUser,
  DbTableMeta,
  UserPermissions,
} from '../features/auth/types';
import { InquiryProvider } from '../features/inquiries/InquiryContext';
import { ThemeProvider } from '../features/theme/ThemeContext';
import { AdminPanel } from './AdminPanel';
import { Home } from './Home';
import { NotFound } from './NotFound';

const ADMIN_PERMS: UserPermissions = {
  canAccessPortal: true,
  canSubmitInquiries: true,
  canManageUsers: true,
  canManageInquiries: true,
  canViewActivityLogs: true,
  canExportData: true,
};

const USER_PERMS: UserPermissions = {
  canAccessPortal: true,
  canSubmitInquiries: true,
  canManageUsers: false,
  canManageInquiries: false,
  canViewActivityLogs: false,
  canExportData: false,
};

function renderWithAuth(initialPath: string) {
  return render(
    <ThemeProvider>
      <AuthProvider>
        <MemoryRouter initialEntries={[initialPath]}>
          <InquiryProvider>
            <Routes>
              <Route element={<Layout />}>
                <Route path="/" element={<Home />} />
                <Route path="/admin" element={<AdminPanel />} />
                <Route path="*" element={<NotFound />} />
              </Route>
            </Routes>
          </InquiryProvider>
        </MemoryRouter>
      </AuthProvider>
    </ThemeProvider>,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  window.localStorage.clear();
});

describe('AdminPanel Enterprise Console: stealth, charts, DB studio & full access control', () => {
  it('hides Admin Panel completely from unauthenticated visitors and renders 404 on /admin', () => {
    renderWithAuth('/admin');
    expect(
      screen.getByRole('heading', { level: 1, name: /we could not find that page/i }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/admin panel/i)).not.toBeInTheDocument();
  });

  it('hides Admin Panel from regular non-admin users even when signed in', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://localhost:4000');
    window.localStorage.setItem('converza-auth-token', 'regular-token');

    const regularUser: AuthUser = {
      id: 'usr_1',
      fullName: 'Riya Client',
      workEmail: 'riya@acme.com',
      companyName: 'Acme Corp',
      phoneNumber: '+91 98765 43210',
      jobTitle: 'Manager',
      role: 'user',
      status: 'active',
      permissions: USER_PERMS,
      createdAt: '2026-11-28T10:00:00.000Z',
      lastLoginAt: '2026-11-28T10:00:00.000Z',
      lastVisitAt: '2026-11-28T12:00:00.000Z',
    };

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.endsWith('/api/auth/me')) {
          return new Response(JSON.stringify({ user: regularUser, inquiries: [] }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        return new Response(JSON.stringify({ message: 'Forbidden' }), { status: 403 });
      }),
    );

    renderWithAuth('/admin');

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { level: 1, name: /we could not find that page/i }),
      ).toBeInTheDocument();
    });
    expect(screen.queryByRole('link', { name: /admin panel/i })).not.toBeInTheDocument();
  });

  it('renders Dashboard graphs, Users & Access, Inquiries CRM, Live Activity, Database Studio & Security', async () => {
    const user = userEvent.setup();
    vi.stubEnv('VITE_API_BASE_URL', 'http://localhost:4000');
    window.localStorage.setItem('converza-auth-token', 'admin-token');

    const adminUser: AdminUserRecord = {
      id: 'usr_admin',
      fullName: 'Aakash Admin',
      workEmail: 'aakash@converza.io',
      companyName: 'Converza Solutions',
      phoneNumber: '+91 98000 11111',
      jobTitle: 'Founder',
      role: 'admin',
      status: 'active',
      permissions: ADMIN_PERMS,
      adminNotes: '',
      createdAt: '2026-11-20T10:00:00.000Z',
      lastLoginAt: '2026-11-28T10:00:00.000Z',
      lastVisitAt: new Date().toISOString(),
      lastIp: '127.0.0.1',
      lastUserAgent: 'Chrome/130.0 Windows',
      lastPath: '/admin',
      visitCount: 8,
      inquiryCount: 0,
      activityCount: 4,
    };

    const clientUser: AdminUserRecord = {
      id: 'usr_client',
      fullName: 'Priya Nair',
      workEmail: 'priya@northbridge.com',
      companyName: 'Northbridge Logistics',
      phoneNumber: '+91 98765 43210',
      jobTitle: 'Ops Director',
      role: 'user',
      status: 'active',
      permissions: USER_PERMS,
      adminNotes: '',
      createdAt: '2026-11-25T09:00:00.000Z',
      lastLoginAt: '2026-11-27T11:00:00.000Z',
      lastVisitAt: '2026-11-28T13:00:00.000Z',
      lastIp: '203.0.113.20',
      lastUserAgent: 'Chrome/130.0 Mac OS',
      lastPath: '/services/custom-crm',
      visitCount: 5,
      inquiryCount: 1,
      activityCount: 3,
    };

    const activities: AdminActivityEntry[] = [
      {
        id: 'act_1',
        userId: 'usr_client',
        actorEmail: 'priya@northbridge.com',
        actorName: 'Priya Nair',
        eventType: 'page_view',
        category: 'navigation',
        path: '/services/custom-crm',
        summary: 'Visited /services/custom-crm',
        metadata: {},
        ipAddress: '203.0.113.20',
        userAgent: 'Chrome/130.0 Mac OS',
        sessionId: 'sess_priya_1',
        createdAt: '2026-11-28T13:00:00.000Z',
      },
    ];

    const overview: AdminOverviewStats = {
      totalUsers: 2,
      activeUsersCount: 2,
      suspendedUsersCount: 0,
      adminUsersCount: 1,
      onlineNowCount: 1,
      activeUsers24h: 2,
      totalInquiries: 1,
      pendingInquiriesCount: 1,
      totalEvents24h: 7,
      pageViews24h: 4,
      failedLogins24h: 0,
      inquiries24h: 1,
      topPaths: [{ path: '/services/custom-crm', hits: 4 }],
      categoryBreakdown: [{ category: 'navigation', count: 4 }],
    };

    const analytics: AdminAnalyticsData = {
      dailySeries: [
        { date: '2026-11-27', events: 3, pageViews: 2, inquiries: 0, signups: 1, failedLogins: 0 },
        { date: '2026-11-28', events: 7, pageViews: 4, inquiries: 1, signups: 1, failedLogins: 0 },
      ],
      hourlySeries24h: [
        { hour: '12:00', events: 2 },
        { hour: '13:00', events: 5 },
      ],
      inquiriesByStatus: [{ status: 'received', count: 1 }],
      inquiriesByService: [{ serviceName: 'Custom CRM', count: 1 }],
      emailHealth: [{ status: 'sent', count: 1 }],
      topPaths: [{ path: '/services/custom-crm', hits: 4 }],
      categoryBreakdown: [{ category: 'navigation', count: 4 }],
    };

    const inquiries: AdminInquiryRecord[] = [
      {
        id: 'inq_101',
        serviceSlug: 'custom-crm',
        serviceName: 'Custom CRM',
        isGeneralGuidance: false,
        contactNumber: '+91 98765 43210',
        workEmail: 'priya@northbridge.com',
        companyName: 'Northbridge Logistics',
        message: 'We need a unified lead intake pipeline with WhatsApp sync.',
        sourcePath: '/services/custom-crm',
        capturedAt: '2026-11-28T09:15:00.000Z',
        status: 'received',
        emailStatus: 'sent',
        emailError: null,
        emailSentAt: '2026-11-28T09:15:05.000Z',
        createdAt: '2026-11-28T09:15:00.000Z',
        updatedAt: '2026-11-28T09:15:05.000Z',
      },
    ];

    const dbTables: DbTableMeta[] = [
      {
        name: 'users',
        rowCount: 2,
        columns: [
          { name: 'id', dataType: 'text', isNullable: false, isPrimaryKey: true, defaultValue: null },
          { name: 'full_name', dataType: 'text', isNullable: false, isPrimaryKey: false, defaultValue: null },
          { name: 'work_email', dataType: 'text', isNullable: false, isPrimaryKey: false, defaultValue: null },
          { name: 'role', dataType: 'text', isNullable: false, isPrimaryKey: false, defaultValue: "'user'" },
        ],
      },
    ];

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.endsWith('/api/auth/me')) {
          return new Response(JSON.stringify({ user: adminUser, inquiries: [] }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        if (url.endsWith('/api/admin/overview')) {
          return new Response(JSON.stringify({ overview }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        if (url.includes('/api/admin/analytics')) {
          return new Response(JSON.stringify({ analytics }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        if (url.endsWith('/api/admin/users')) {
          return new Response(
            JSON.stringify({ users: [adminUser, clientUser], count: 2 }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }
        if (url.includes('/api/admin/activity')) {
          return new Response(JSON.stringify({ items: activities, count: 1 }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        if (url.endsWith('/api/admin/users/usr_client/activity')) {
          return new Response(
            JSON.stringify({
              user: clientUser,
              inquiries: [inquiries[0]],
              activities,
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }
        if (url.endsWith('/api/admin/users/usr_client/access') && init?.method === 'PATCH') {
          return new Response(
            JSON.stringify({ user: clientUser }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }
        if (url.endsWith('/api/admin/users/usr_client/role') && init?.method === 'PATCH') {
          return new Response(
            JSON.stringify({ user: { ...clientUser, role: 'admin', permissions: ADMIN_PERMS } }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }
        if (url.endsWith('/api/admin/inquiries')) {
          return new Response(JSON.stringify({ items: inquiries, count: 1 }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        if (url.endsWith('/api/admin/inquiries/inq_101') && init?.method === 'PATCH') {
          return new Response(
            JSON.stringify({ inquiry: { ...inquiries[0], status: 'qualified' } }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }
        if (url.endsWith('/api/admin/db/tables')) {
          return new Response(JSON.stringify({ tables: dbTables }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        if (url.includes('/api/admin/db/tables/users/rows') && (!init?.method || init.method === 'GET')) {
          return new Response(
            JSON.stringify({
              table: 'users',
              primaryKey: 'id',
              columns: dbTables[0].columns,
              rows: [
                { id: 'usr_admin', full_name: 'Aakash Admin', work_email: 'aakash@converza.io', role: 'admin' },
                { id: 'usr_client', full_name: 'Priya Nair', work_email: 'priya@northbridge.com', role: 'user' },
              ],
              total: 2,
              limit: 25,
              offset: 0,
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }
        if (url.endsWith('/api/admin/db/query') && init?.method === 'POST') {
          return new Response(
            JSON.stringify({
              result: {
                command: 'SELECT',
                rowCount: 2,
                fields: ['id', 'work_email', 'role'],
                rows: [
                  { id: 'usr_admin', work_email: 'aakash@converza.io', role: 'admin' },
                  { id: 'usr_client', work_email: 'priya@northbridge.com', role: 'user' },
                ],
                durationMs: 2.1,
              },
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      }),
    );

    renderWithAuth('/admin');

    // 1. Dashboard & Graphs section loads by default
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: /executive dashboard & analytics/i,
      }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('img', { name: /14-day workspace activity trend chart/i }),
    ).toBeInTheDocument();
    expect(await screen.findByRole('img', { name: /inquiries by status/i })).toBeInTheDocument();

    // 2. Navigate to Users & Access section
    const sidebar = screen.getByLabelText(/admin console navigation/i);
    await user.click(within(sidebar).getByRole('button', { name: /users & access/i }));

    expect(await screen.findByText('Priya Nair')).toBeInTheDocument();
    const priyaCard = screen.getByText('Priya Nair').closest('article');
    expect(priyaCard).toBeTruthy();

    // Promote user to admin
    await user.click(within(priyaCard!).getByRole('button', { name: /make admin/i }));
    expect(
      await screen.findByText(/priya nair \(priya@northbridge\.com\) now has admin access/i),
    ).toBeInTheDocument();

    // 3. Navigate to Inquiries CRM section
    await user.click(within(sidebar).getByRole('button', { name: /inquiries crm/i }));
    expect(
      await screen.findByText(/we need a unified lead intake pipeline with whatsapp sync\./i),
    ).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Status'), 'qualified');
    expect(await screen.findByText(/updated to "qualified"/i)).toBeInTheDocument();

    // 4. Navigate to Database Studio section & run SQL query
    await user.click(within(sidebar).getByRole('button', { name: /database studio/i }));
    expect(await screen.findByText('aakash@converza.io')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /sql query console/i }));
    await user.click(screen.getByRole('button', { name: /run sql query/i }));
    expect(await screen.findByText(/sql select completed/i)).toBeInTheDocument();
  });
});
