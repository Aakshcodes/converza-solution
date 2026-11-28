import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Layout } from '../components/layout/Layout';
import { AuthProvider } from '../features/auth/AuthContext';
import type {
  AdminActivityEntry,
  AdminInquiryRecord,
  AdminOverviewStats,
  AdminUserRecord,
  AuthUser,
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

describe('AdminPanel stealth access, activity monitoring & full access control', () => {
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

  it('renders live activity monitoring, user inspector, granular access control, role promotion, and inquiries', async () => {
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
          const parsed = JSON.parse(String(init.body ?? '{}')) as {
            status?: 'active' | 'suspended';
            permissions?: Partial<UserPermissions>;
            adminNotes?: string;
          };
          return new Response(
            JSON.stringify({
              user: {
                ...clientUser,
                status: parsed.status ?? clientUser.status,
                permissions: { ...clientUser.permissions, ...parsed.permissions },
                adminNotes: parsed.adminNotes ?? clientUser.adminNotes,
              },
            }),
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
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      }),
    );

    renderWithAuth('/admin');

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: /workspace control & activity monitor/i,
      }),
    ).toBeInTheDocument();

    // Header shows Admin Panel link exclusively to admin
    expect(screen.getByRole('link', { name: /admin panel/i })).toBeInTheDocument();

    // Users tab displays username, email, contact, IP/route
    expect(await screen.findByText('Priya Nair')).toBeInTheDocument();
    expect(screen.getByText('priya@northbridge.com')).toBeInTheDocument();
    expect(screen.getByText('+91 98765 43210')).toBeInTheDocument();

    // Open User Inspector & Access Control Drawer
    const priyaCard = screen.getByText('Priya Nair').closest('article');
    expect(priyaCard).toBeTruthy();
    await user.click(within(priyaCard!).getByRole('button', { name: /inspect & access/i }));

    const drawer = await screen.findByRole('dialog');
    expect(within(drawer).getByText(/session & device footprint/i)).toBeInTheDocument();
    expect(within(drawer).getByText(/visited \/services\/custom-crm/i)).toBeInTheDocument();

    // Toggle permission & save access control
    const inquiryPermCheckbox = within(drawer).getByLabelText(/submit service inquiries/i);
    await user.click(inquiryPermCheckbox);
    await user.click(within(drawer).getByRole('button', { name: /save access control/i }));
    expect(
      await screen.findByText(/saved access control settings for priya@northbridge\.com/i),
    ).toBeInTheDocument();

    await user.click(within(drawer).getByRole('button', { name: /close user inspector/i }));

    // Promote user to admin
    await user.click(within(priyaCard!).getByRole('button', { name: /make admin/i }));
    expect(
      await screen.findByText(/priya nair \(priya@northbridge\.com\) now has admin access/i),
    ).toBeInTheDocument();

    // Live Activity tab shows top visited routes and event stream
    await user.click(screen.getByRole('tab', { name: /live activity/i }));
    expect(await screen.findByText(/top visited routes/i)).toBeInTheDocument();
    expect(screen.getByText(/visited \/services\/custom-crm/i)).toBeInTheDocument();

    // Switch to All Inquiries tab and update status
    await user.click(screen.getByRole('tab', { name: /all inquiries/i }));
    expect(
      await screen.findByText(/we need a unified lead intake pipeline with whatsapp sync\./i),
    ).toBeInTheDocument();
    const statusSelect = screen.getByLabelText('Status');
    await user.selectOptions(statusSelect, 'qualified');
    expect(await screen.findByText(/updated to "qualified"/i)).toBeInTheDocument();
  });
});
