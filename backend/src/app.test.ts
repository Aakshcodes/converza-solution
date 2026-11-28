import { describe, expect, it, vi } from 'vitest';
import type {
  ActivityLogEntry,
  ActivityRepository,
  MonitoringOverview,
} from './activity/repository.js';
import type { DbExplorerRepository } from './admin/dbExplorer.js';
import { createApp } from './app.js';
import {
  defaultPermissionsForRole,
  resolveUserPermissions,
  type AccessControlUpdate,
  type AdminProfileUpdate,
  type AdminUserSummary,
  type PublicUser,
  type StoredUserRecord,
  type UserRepository,
  type UserRole,
  type VisitMetadataInput,
} from './auth/repository.js';
import type {
  EmailDeliveryStatus,
  InquiryRepository,
  StoredInquiry,
} from './inquiries/repository.js';
import type { InquiryStatus, ValidatedInquiryInput } from './inquiries/validation.js';
import { formatInquiryEmailContent, type InquiryNotifier } from './notifications/email.js';

function createMemoryStores() {
  const inquiryRows: StoredInquiry[] = [];
  const userRows: StoredUserRecord[] = [];
  const activityRows: ActivityLogEntry[] = [];

  const repository: InquiryRepository = {
    async create(input: ValidatedInquiryInput) {
      const now = new Date().toISOString();
      const row: StoredInquiry = {
        ...input,
        id: `inq_test_${inquiryRows.length + 1}`,
        status: 'received',
        emailStatus: 'pending',
        emailError: null,
        emailSentAt: null,
        createdAt: now,
        updatedAt: now,
      };
      inquiryRows.unshift(row);
      return row;
    },
    async list(options = {}) {
      const filtered = options.status
        ? inquiryRows.filter((item) => item.status === options.status)
        : inquiryRows;
      return filtered.slice(0, options.limit ?? 50);
    },
    async updateStatus(id: string, status: InquiryStatus) {
      const found = inquiryRows.find((item) => item.id === id);
      if (!found) return null;
      found.status = status;
      found.updatedAt = new Date().toISOString();
      return found;
    },
    async updateByAdmin(id, update) {
      const found = inquiryRows.find((item) => item.id === id);
      if (!found) return null;
      if (update.status) found.status = update.status;
      if (typeof update.serviceName === 'string') found.serviceName = update.serviceName.trim();
      if (typeof update.companyName === 'string') found.companyName = update.companyName.trim();
      if (typeof update.workEmail === 'string') found.workEmail = update.workEmail.trim().toLowerCase();
      if (typeof update.contactNumber === 'string') found.contactNumber = update.contactNumber.trim();
      if (typeof update.message === 'string') found.message = update.message.trim();
      found.updatedAt = new Date().toISOString();
      return found;
    },
    async deleteById(id: string) {
      const idx = inquiryRows.findIndex((item) => item.id === id);
      if (idx === -1) return false;
      inquiryRows.splice(idx, 1);
      return true;
    },
    async updateEmailDelivery(
      id: string,
      delivery: { status: EmailDeliveryStatus; error?: string | null },
    ) {
      const found = inquiryRows.find((item) => item.id === id);
      if (!found) return;
      found.emailStatus = delivery.status;
      found.emailError = delivery.error ?? null;
      if (delivery.status === 'sent') {
        found.emailSentAt = new Date().toISOString();
      }
    },
  };

  const userRepository: UserRepository = {
    async findByEmail(workEmail: string) {
      return (
        userRows.find((u) => u.workEmail.toLowerCase() === workEmail.trim().toLowerCase()) ?? null
      );
    },
    async findById(id: string): Promise<PublicUser | null> {
      const found = userRows.find((u) => u.id === id);
      if (!found) return null;
      const { passwordHash: _ignored, ...pub } = found;
      void _ignored;
      return pub;
    },
    async create(input) {
      const now = new Date().toISOString();
      const rec: StoredUserRecord = {
        id: `usr_test_${userRows.length + 1}`,
        fullName: input.fullName,
        workEmail: input.workEmail,
        companyName: input.companyName,
        phoneNumber: input.phoneNumber,
        jobTitle: input.jobTitle,
        role: 'user',
        status: 'active',
        permissions: defaultPermissionsForRole('user'),
        adminNotes: '',
        passwordHash: input.passwordHash,
        createdAt: now,
        lastLoginAt: now,
        lastVisitAt: now,
        lastIp: null,
        lastUserAgent: null,
        lastPath: null,
        visitCount: 1,
      };
      userRows.push(rec);
      const { passwordHash: _ignored, ...pub } = rec;
      void _ignored;
      return pub;
    },
    async touchLastLogin(id: string, meta?: VisitMetadataInput) {
      const found = userRows.find((u) => u.id === id);
      if (found) {
        const now = new Date().toISOString();
        found.lastLoginAt = now;
        found.lastVisitAt = now;
        found.visitCount += 1;
        if (meta?.ipAddress) found.lastIp = meta.ipAddress;
        if (meta?.userAgent) found.lastUserAgent = meta.userAgent;
        if (meta?.path) found.lastPath = meta.path;
      }
    },
    async touchLastVisit(id: string, meta?: VisitMetadataInput) {
      const found = userRows.find((u) => u.id === id);
      if (found) {
        found.lastVisitAt = new Date().toISOString();
        if (meta?.incrementVisit) found.visitCount += 1;
        if (meta?.ipAddress) found.lastIp = meta.ipAddress;
        if (meta?.userAgent) found.lastUserAgent = meta.userAgent;
        if (meta?.path) found.lastPath = meta.path;
      }
    },
    async listAllUsers(): Promise<AdminUserSummary[]> {
      return userRows.map((u) => {
        const { passwordHash: _ignored, ...pub } = u;
        void _ignored;
        return {
          ...pub,
          inquiryCount: inquiryRows.filter(
            (i) => i.workEmail.toLowerCase() === u.workEmail.toLowerCase(),
          ).length,
          activityCount: activityRows.filter((a) => a.userId === u.id).length,
        };
      });
    },
    async updateUserRole(id: string, role: UserRole): Promise<PublicUser | null> {
      const found = userRows.find((u) => u.id === id);
      if (!found) return null;
      found.role = role;
      found.permissions = defaultPermissionsForRole(role);
      const { passwordHash: _ignored, ...pub } = found;
      void _ignored;
      return pub;
    },
    async updateAccessControl(id: string, update: AccessControlUpdate): Promise<PublicUser | null> {
      const found = userRows.find((u) => u.id === id);
      if (!found) return null;
      if (update.status) found.status = update.status;
      if (update.permissions) {
        found.permissions = { ...found.permissions, ...update.permissions };
      }
      if (typeof update.adminNotes === 'string') {
        found.adminNotes = update.adminNotes;
      }
      const { passwordHash: _ignored, ...pub } = found;
      void _ignored;
      return pub;
    },
    async updateProfileByAdmin(id: string, update: AdminProfileUpdate): Promise<PublicUser | null> {
      const found = userRows.find((u) => u.id === id);
      if (!found) return null;
      if (typeof update.fullName === 'string') found.fullName = update.fullName.trim();
      if (typeof update.workEmail === 'string') found.workEmail = update.workEmail.trim().toLowerCase();
      if (typeof update.companyName === 'string') found.companyName = update.companyName.trim();
      if (typeof update.phoneNumber === 'string') found.phoneNumber = update.phoneNumber.trim();
      if (typeof update.jobTitle === 'string') found.jobTitle = update.jobTitle.trim();
      if (typeof update.passwordHash === 'string') found.passwordHash = update.passwordHash;
      const { passwordHash: _ignored, ...pub } = found;
      void _ignored;
      return pub;
    },
    async deleteUser(id: string): Promise<boolean> {
      const idx = userRows.findIndex((u) => u.id === id);
      if (idx === -1) return false;
      userRows.splice(idx, 1);
      return true;
    },
    async listInquiriesForEmail(workEmail: string) {
      return inquiryRows
        .filter((i) => i.workEmail.toLowerCase() === workEmail.toLowerCase())
        .map((i) => ({
          id: i.id,
          serviceSlug: i.serviceSlug,
          serviceName: i.serviceName,
          companyName: i.companyName,
          message: i.message,
          status: i.status,
          createdAt: i.createdAt,
        }));
    },
  };

  const activityRepository: ActivityRepository = {
    async record(input) {
      const entry: ActivityLogEntry = {
        id: `act_test_${activityRows.length + 1}`,
        userId: input.userId ?? null,
        actorEmail: input.actorEmail ?? null,
        actorName: input.actorName ?? null,
        eventType: input.eventType,
        category: input.category,
        path: input.path ?? '/',
        summary: input.summary,
        metadata: input.metadata ?? {},
        ipAddress: input.ipAddress ?? null,
        userAgent: input.userAgent ?? null,
        sessionId: input.sessionId ?? null,
        createdAt: new Date().toISOString(),
      };
      activityRows.unshift(entry);
      return entry;
    },
    async list(options = {}) {
      let filtered = activityRows;
      if (options.category) filtered = filtered.filter((a) => a.category === options.category);
      if (options.eventType) filtered = filtered.filter((a) => a.eventType === options.eventType);
      if (options.userId) filtered = filtered.filter((a) => a.userId === options.userId);
      if (options.search) {
        const q = options.search.toLowerCase();
        filtered = filtered.filter(
          (a) =>
            (a.actorEmail ?? '').toLowerCase().includes(q) ||
            (a.actorName ?? '').toLowerCase().includes(q) ||
            a.summary.toLowerCase().includes(q) ||
            a.path.toLowerCase().includes(q),
        );
      }
      return filtered.slice(0, options.limit ?? 150);
    },
    async getOverview(): Promise<MonitoringOverview> {
      return {
        totalUsers: userRows.length,
        activeUsersCount: userRows.filter((u) => u.status === 'active').length,
        suspendedUsersCount: userRows.filter((u) => u.status === 'suspended').length,
        adminUsersCount: userRows.filter((u) => u.role === 'admin').length,
        onlineNowCount: userRows.length,
        activeUsers24h: userRows.length,
        totalInquiries: inquiryRows.length,
        pendingInquiriesCount: inquiryRows.filter((i) => i.status === 'received').length,
        totalEvents24h: activityRows.length,
        pageViews24h: activityRows.filter((a) => a.eventType === 'page_view').length,
        failedLogins24h: activityRows.filter(
          (a) => a.eventType === 'login_failed' || a.eventType === 'login_blocked',
        ).length,
        inquiries24h: inquiryRows.length,
        topPaths: [],
        categoryBreakdown: [],
      };
    },
    async getAnalytics() {
      return {
        dailySeries: [],
        hourlySeries24h: [],
        inquiriesByStatus: [],
        inquiriesByService: [],
        emailHealth: [],
        topPaths: [],
        categoryBreakdown: [],
      };
    },
    async pruneOlderThan() {
      return 0;
    },
  };

  const dbExplorer: DbExplorerRepository = {
    async listTables() {
      return [
        {
          name: 'users',
          rowCount: userRows.length,
          columns: [
            { name: 'id', dataType: 'text', isNullable: false, isPrimaryKey: true, defaultValue: null },
            { name: 'full_name', dataType: 'text', isNullable: false, isPrimaryKey: false, defaultValue: null },
            { name: 'work_email', dataType: 'text', isNullable: false, isPrimaryKey: false, defaultValue: null },
            { name: 'role', dataType: 'text', isNullable: false, isPrimaryKey: false, defaultValue: "'user'" },
          ],
        },
        {
          name: 'inquiries',
          rowCount: inquiryRows.length,
          columns: [
            { name: 'id', dataType: 'text', isNullable: false, isPrimaryKey: true, defaultValue: null },
            { name: 'company_name', dataType: 'text', isNullable: false, isPrimaryKey: false, defaultValue: null },
          ],
        },
      ];
    },
    async getTableRows(tableName) {
      return {
        table: tableName,
        primaryKey: 'id',
        columns: [
          { name: 'id', dataType: 'text', isNullable: false, isPrimaryKey: true, defaultValue: null },
          { name: 'full_name', dataType: 'text', isNullable: false, isPrimaryKey: false, defaultValue: null },
        ],
        rows: userRows.map((u) => ({ id: u.id, full_name: u.fullName })),
        total: userRows.length,
        limit: 50,
        offset: 0,
      };
    },
    async insertRow(_table, values) {
      return { id: 'row_new', ...values };
    },
    async updateRow(_table, pkValue, updates) {
      return { id: pkValue, ...updates };
    },
    async deleteRow() {
      return true;
    },
    async executeSql(sql) {
      return {
        command: sql.trim().split(/\s+/)[0]?.toUpperCase() ?? 'SELECT',
        rowCount: userRows.length,
        fields: ['id', 'work_email', 'role'],
        rows: userRows.map((u) => ({ id: u.id, work_email: u.workEmail, role: u.role })),
        durationMs: 1.4,
      };
    },
  };

  return { repository, userRepository, activityRepository, dbExplorer };
}

function makeTestApp(options?: { maxRequests?: number; notifyInquiry?: InquiryNotifier }) {
  const { repository, userRepository, activityRepository, dbExplorer } = createMemoryStores();
  const app = createApp({
    repository,
    userRepository,
    activityRepository,
    dbExplorer,
    checkHealth: async () => true,
    notifyInquiry: options?.notifyInquiry,
    corsOrigins: ['http://localhost:5173'],
    adminApiKey: 'secret-test-key',
    authSecret: 'unit-test-auth-secret-value-12345',
    authTokenTtlDays: 7,
    rateLimitWindowMs: 60_000,
    rateLimitMax: options?.maxRequests ?? 10,
  });
  return { app, userRepository };
}

describe('Converza Part B inquiry, email routing & auth API', () => {
  it('returns healthy DB status on GET /health', async () => {
    const { app } = makeTestApp();
    const res = await app.request('/health');
    expect(res.status).toBe(200);
    const body = (await res.json()) as { ok: boolean; database: string };
    expect(body.ok).toBe(true);
    expect(body.database).toBe('connected');
  });

  it('stores inquiry in DB, routes email notification, and records emailStatus', async () => {
    const notifier = vi.fn<InquiryNotifier>(async () => ({
      status: 'sent',
      provider: 'smtp',
    }));
    const { app } = makeTestApp({ notifyInquiry: notifier });

    const res = await app.request('/api/inquiries', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://localhost:5173',
      },
      body: JSON.stringify({
        serviceSlug: 'custom-crm',
        serviceName: 'Custom CRM',
        isGeneralGuidance: false,
        contactNumber: '+1 555 234 5678',
        workEmail: '  Alex@Company.com ',
        companyName: 'Northbridge Logistics',
        message: 'We want leads from WhatsApp and web forms in one CRM pipeline.',
        sourcePath: '/services/custom-crm?utm=ignored',
        capturedAt: '2026-11-28T10:15:00.000Z',
      }),
    });

    expect(res.status).toBe(201);
    expect(res.headers.get('access-control-allow-origin')).toBe('http://localhost:5173');
    const body = (await res.json()) as {
      id: string;
      status: string;
      receivedAt: string;
      emailStatus: string;
    };
    expect(body.id).toBe('inq_test_1');
    expect(body.status).toBe('received');
    expect(body.emailStatus).toBe('sent');
    expect(notifier).toHaveBeenCalledTimes(1);

    const unauthRes = await app.request('/api/inquiries');
    expect(unauthRes.status).toBe(401);

    const authRes = await app.request('/api/inquiries', {
      headers: { 'x-api-key': 'secret-test-key' },
    });
    expect(authRes.status).toBe(200);
    const listBody = (await authRes.json()) as { items: StoredInquiry[]; count: number };
    expect(listBody.count).toBe(1);
    expect(listBody.items[0].workEmail).toBe('alex@company.com');
    expect(listBody.items[0].sourcePath).toBe('/services/custom-crm');
    expect(listBody.items[0].emailStatus).toBe('sent');
    expect(listBody.items[0].emailSentAt).toBeTruthy();
  });

  it('still persists inquiry in DB even when email notification throws or fails', async () => {
    const failingNotifier = vi.fn<InquiryNotifier>(async () => {
      throw new Error('SMTP connection refused');
    });
    const { app } = makeTestApp({ notifyInquiry: failingNotifier });

    const res = await app.request('/api/inquiries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        serviceSlug: 'help-me-choose',
        serviceName: 'Help me choose',
        isGeneralGuidance: true,
        contactNumber: '+91 98765 43210',
        workEmail: 'lead@company.in',
        companyName: 'Acme Logistics',
        message: 'Need help selecting the right automation workflow.',
        sourcePath: '/',
      }),
    });

    expect(res.status).toBe(201);
    const body = (await res.json()) as { id: string; emailStatus: string };
    expect(body.id).toBe('inq_test_1');
    expect(body.emailStatus).toBe('failed');

    const authRes = await app.request('/api/inquiries', {
      headers: { 'x-api-key': 'secret-test-key' },
    });
    const listBody = (await authRes.json()) as { items: StoredInquiry[] };
    expect(listBody.items[0].emailStatus).toBe('failed');
    expect(listBody.items[0].emailError).toContain('SMTP connection refused');
  });

  it('formats and HTML-escapes inquiry email content safely', () => {
    const formatted = formatInquiryEmailContent({
      id: 'inq_123',
      serviceSlug: 'custom-erp',
      serviceName: 'Custom ERP',
      isGeneralGuidance: false,
      contactNumber: '+91 98765 43210',
      workEmail: 'ops@acme.com',
      companyName: 'Acme <Ops> & Co',
      message: 'Need <script>alert(1)</script> multi-warehouse approvals.',
      sourcePath: '/services/custom-erp',
      capturedAt: '2026-11-28T10:15:00.000Z',
      status: 'received',
      emailStatus: 'pending',
      emailError: null,
      emailSentAt: null,
      createdAt: '2026-11-28T10:15:00.000Z',
      updatedAt: '2026-11-28T10:15:00.000Z',
    });

    expect(formatted.subject).toBe('[Converza Inquiry] Custom ERP — Acme <Ops> & Co');
    expect(formatted.html).toContain('Acme &lt;Ops&gt; &amp; Co');
    expect(formatted.html).toContain('Custom ERP (custom-erp)');
    expect(formatted.html).not.toContain('<script>');
    expect(formatted.text).toContain('ops@acme.com');

    const pageContextFormatted = formatInquiryEmailContent({
      id: 'inq_456',
      serviceSlug: null,
      serviceName: 'Help me choose',
      isGeneralGuidance: true,
      contactNumber: '+91 98765 43210',
      workEmail: 'lead@acme.com',
      companyName: 'Acme Logistics',
      message: 'Interested in automating WhatsApp lead intake.',
      sourcePath: '/services/whatsapp-automation',
      capturedAt: '2026-11-28T10:15:00.000Z',
      status: 'received',
      emailStatus: 'pending',
      emailError: null,
      emailSentAt: null,
      createdAt: '2026-11-28T10:15:00.000Z',
      updatedAt: '2026-11-28T10:15:00.000Z',
    });

    expect(pageContextFormatted.subject).toBe(
      '[Converza Inquiry] WhatsApp Automation (Help me choose) — Acme Logistics',
    );
    expect(pageContextFormatted.text).toContain('Help me choose — raised from WhatsApp Automation');
    expect(pageContextFormatted.html).toContain('WhatsApp Automation (/services/whatsapp-automation)');
  });

  it('returns structured fieldErrors with 400 on invalid inquiry data', async () => {
    const { app } = makeTestApp();
    const res = await app.request('/api/inquiries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        serviceSlug: 'unknown-slug',
        contactNumber: '123',
        workEmail: 'not-an-email',
        companyName: 'A',
        message: 'short',
      }),
    });

    expect(res.status).toBe(400);
    const body = (await res.json()) as {
      message: string;
      fieldErrors: Record<string, string>;
    };
    expect(body.message).toBe('Validation failed');
    expect(body.fieldErrors.service).toBeTruthy();
    expect(body.fieldErrors.contactNumber).toBeTruthy();
    expect(body.fieldErrors.workEmail).toBeTruthy();
    expect(body.fieldErrors.companyName).toBeTruthy();
    expect(body.fieldErrors.message).toBeTruthy();
  });

  it('enforces per-IP rate limiting with 429', async () => {
    const { app } = makeTestApp({ maxRequests: 1 });
    const payload = JSON.stringify({
      serviceSlug: null,
      serviceName: 'Help me choose',
      isGeneralGuidance: true,
      contactNumber: '+91 98765 43210',
      workEmail: 'ops@acme.in',
      companyName: 'Acme Ops',
      message: 'Automate inbound WhatsApp and CRM lead qualification.',
      sourcePath: '/',
    });

    const first = await app.request('/api/inquiries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.5' },
      body: payload,
    });
    expect(first.status).toBe(201);

    const second = await app.request('/api/inquiries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.5' },
      body: payload,
    });
    expect(second.status).toBe(429);
  });

  it('supports complete signup, duplicate prevention, login, and /me session verification', async () => {
    const { app } = makeTestApp();

    await app.request('/api/inquiries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        serviceSlug: 'whatsapp-automation',
        serviceName: 'WhatsApp Automation',
        isGeneralGuidance: false,
        contactNumber: '+91 98765 43210',
        workEmail: 'aakash@converza.io',
        companyName: 'Converza Ops',
        message: 'Route WhatsApp inquiries into regional sales queues.',
        sourcePath: '/',
      }),
    });

    const signupRes = await app.request('/api/auth/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Aakash Verma',
        workEmail: 'Aakash@Converza.io',
        companyName: 'Converza Ops',
        phoneNumber: '+91 98765 43210',
        jobTitle: 'Founder',
        password: 'Password123',
      }),
    });
    expect(signupRes.status).toBe(201);
    const signupBody = (await signupRes.json()) as {
      user: PublicUser;
      token: string;
      inquiries: Array<{ serviceName: string }>;
    };
    expect(signupBody.user.workEmail).toBe('aakash@converza.io');
    expect(signupBody.user.fullName).toBe('Aakash Verma');
    expect(signupBody.token).toBeTruthy();
    expect(signupBody.inquiries).toHaveLength(1);
    expect(signupBody.inquiries[0].serviceName).toBe('WhatsApp Automation');

    const dupRes = await app.request('/api/auth/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Aakash Verma',
        workEmail: 'aakash@converza.io',
        companyName: 'Converza Ops',
        phoneNumber: '+91 98765 43210',
        password: 'Password123',
      }),
    });
    expect(dupRes.status).toBe(409);

    const badLogin = await app.request('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        workEmail: 'aakash@converza.io',
        password: 'WrongPassword1',
      }),
    });
    expect(badLogin.status).toBe(401);

    const loginRes = await app.request('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        workEmail: 'aakash@converza.io',
        password: 'Password123',
      }),
    });
    expect(loginRes.status).toBe(200);
    const loginBody = (await loginRes.json()) as { user: PublicUser; token: string };
    expect(loginBody.token).toBeTruthy();

    const meRes = await app.request('/api/auth/me', {
      headers: { Authorization: `Bearer ${loginBody.token}` },
    });
    expect(meRes.status).toBe(200);
    const meBody = (await meRes.json()) as { user: PublicUser; inquiries: Array<unknown> };
    expect(meBody.user.companyName).toBe('Converza Ops');
    expect(meBody.user.role).toBe('user');
    expect(meBody.user.lastVisitAt).toBeTruthy();
    expect(meBody.inquiries).toHaveLength(1);
  });

  it('restricts admin endpoints to DB-verified admins and supports user role promotion and inquiry management', async () => {
    const { app, userRepository } = makeTestApp();

    // 1. Create an inquiry
    await app.request('/api/inquiries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        serviceSlug: 'custom-crm',
        serviceName: 'Custom CRM',
        isGeneralGuidance: false,
        contactNumber: '+91 98765 00001',
        workEmail: 'client@acme.io',
        companyName: 'Acme Corp',
        message: 'Need a tailored CRM pipeline with automated follow-ups.',
        sourcePath: '/services/custom-crm',
      }),
    });

    // 2. Sign up two users: first becomes DB-promoted admin, second stays regular user
    const adminSignup = await app.request('/api/auth/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Aakash Admin',
        workEmail: 'admin@converza.io',
        companyName: 'Converza Solutions',
        phoneNumber: '+91 98000 11111',
        jobTitle: 'Founder',
        password: 'Password123',
      }),
    });
    const adminData = (await adminSignup.json()) as { user: PublicUser; token: string };

    const clientSignup = await app.request('/api/auth/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Riya Client',
        workEmail: 'client@acme.io',
        companyName: 'Acme Corp',
        phoneNumber: '+91 98765 00001',
        jobTitle: 'Ops Head',
        password: 'Password123',
      }),
    });
    const clientData = (await clientSignup.json()) as { user: PublicUser; token: string };

    // 3. Unauthenticated and non-admin users are blocked
    expect((await app.request('/api/admin/users')).status).toBe(401);
    expect(
      (
        await app.request('/api/admin/users', {
          headers: { Authorization: `Bearer ${clientData.token}` },
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await app.request('/api/admin/inquiries', {
          headers: { Authorization: `Bearer ${clientData.token}` },
        })
      ).status,
    ).toBe(403);

    // 4. Grant admin role in DB (simulating SQL: UPDATE users SET role = 'admin' WHERE ...)
    await userRepository.updateUserRole(adminData.user.id, 'admin');

    // 5. DB-verified admin can view all users with email, contact, lastVisitAt, and inquiryCount
    const usersRes = await app.request('/api/admin/users', {
      headers: { Authorization: `Bearer ${adminData.token}` },
    });
    expect(usersRes.status).toBe(200);
    const usersBody = (await usersRes.json()) as {
      users: AdminUserSummary[];
      count: number;
    };
    expect(usersBody.count).toBe(2);
    const riya = usersBody.users.find((u) => u.workEmail === 'client@acme.io');
    expect(riya).toBeTruthy();
    expect(riya?.phoneNumber).toBe('+91 98765 00001');
    expect(riya?.lastVisitAt).toBeTruthy();
    expect(riya?.inquiryCount).toBe(1);
    expect(riya?.role).toBe('user');

    // 6. Admin can list all inquiries and update inquiry status
    const inqRes = await app.request('/api/admin/inquiries', {
      headers: { Authorization: `Bearer ${adminData.token}` },
    });
    expect(inqRes.status).toBe(200);
    const inqBody = (await inqRes.json()) as { items: StoredInquiry[]; count: number };
    expect(inqBody.count).toBe(1);
    expect(inqBody.items[0].companyName).toBe('Acme Corp');

    const patchInqRes = await app.request(`/api/admin/inquiries/${inqBody.items[0].id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminData.token}`,
      },
      body: JSON.stringify({ status: 'qualified' }),
    });
    expect(patchInqRes.status).toBe(200);
    const patchInqBody = (await patchInqRes.json()) as { inquiry: StoredInquiry };
    expect(patchInqBody.inquiry.status).toBe('qualified');

    // 7. Admin cannot self-demote, but can promote another user to admin
    const selfDemoteRes = await app.request(`/api/admin/users/${adminData.user.id}/role`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminData.token}`,
      },
      body: JSON.stringify({ role: 'user' }),
    });
    expect(selfDemoteRes.status).toBe(400);

    const promoteRes = await app.request(`/api/admin/users/${clientData.user.id}/role`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminData.token}`,
      },
      body: JSON.stringify({ role: 'admin' }),
    });
    expect(promoteRes.status).toBe(200);
    const promoteBody = (await promoteRes.json()) as { user: PublicUser };
    expect(promoteBody.user.role).toBe('admin');

    // 8. Newly promoted user can now access admin endpoints immediately
    const promotedAccess = await app.request('/api/admin/users', {
      headers: { Authorization: `Bearer ${clientData.token}` },
    });
    expect(promotedAccess.status).toBe(200);
  });

  it('tracks live user activities, enforces suspension & granular permissions, and exposes inspector & overview', async () => {
    const { app, userRepository } = makeTestApp();

    const adminSignup = await app.request('/api/auth/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Root Admin',
        workEmail: 'root@converza.io',
        companyName: 'Converza Solutions',
        phoneNumber: '+91 98000 11111',
        password: 'Password123',
      }),
    });
    const adminData = (await adminSignup.json()) as { user: PublicUser; token: string };
    await userRepository.updateUserRole(adminData.user.id, 'admin');

    const userSignup = await app.request('/api/auth/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Vikram Ops',
        workEmail: 'vikram@company.io',
        companyName: 'Vikram Logistics',
        phoneNumber: '+91 98111 22222',
        password: 'Password123',
      }),
    });
    const userData = (await userSignup.json()) as { user: PublicUser; token: string };

    // Track navigation activity for signed-in user
    const trackRes = await app.request('/api/activity/track', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userData.token}`,
        'x-forwarded-for': '203.0.113.42',
      },
      body: JSON.stringify({
        eventType: 'page_view',
        category: 'navigation',
        path: '/services/custom-crm',
        summary: 'Viewed Custom CRM service',
        sessionId: 'sess_vikram_1',
      }),
    });
    expect(trackRes.status).toBe(202);

    // Overview & activity feed reflect tracked events
    const overviewRes = await app.request('/api/admin/overview', {
      headers: { Authorization: `Bearer ${adminData.token}` },
    });
    expect(overviewRes.status).toBe(200);
    const overviewBody = (await overviewRes.json()) as { overview: MonitoringOverview };
    expect(overviewBody.overview.totalUsers).toBe(2);
    expect(overviewBody.overview.pageViews24h).toBeGreaterThanOrEqual(1);

    const inspectRes = await app.request(`/api/admin/users/${userData.user.id}/activity`, {
      headers: { Authorization: `Bearer ${adminData.token}` },
    });
    expect(inspectRes.status).toBe(200);
    const inspectBody = (await inspectRes.json()) as {
      user: PublicUser;
      activities: ActivityLogEntry[];
    };
    expect(inspectBody.user.lastIp).toBe('203.0.113.42');
    expect(inspectBody.user.lastPath).toBe('/services/custom-crm');
    expect(inspectBody.activities.some((a) => a.path === '/services/custom-crm')).toBe(true);

    // Restrict inquiry submission permission
    const restrictRes = await app.request(`/api/admin/users/${userData.user.id}/access`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminData.token}`,
      },
      body: JSON.stringify({
        permissions: { canSubmitInquiries: false },
        adminNotes: 'Paused inquiry access during review',
      }),
    });
    expect(restrictRes.status).toBe(200);

    const blockedInquiryRes = await app.request('/api/inquiries', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userData.token}`,
      },
      body: JSON.stringify({
        serviceSlug: 'custom-crm',
        serviceName: 'Custom CRM',
        isGeneralGuidance: false,
        contactNumber: '+91 98111 22222',
        workEmail: 'vikram@company.io',
        companyName: 'Vikram Logistics',
        message: 'Trying to submit inquiry while restricted.',
        sourcePath: '/',
      }),
    });
    expect(blockedInquiryRes.status).toBe(403);

    // Suspend user -> login and /me are immediately blocked with 403
    const suspendRes = await app.request(`/api/admin/users/${userData.user.id}/access`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminData.token}`,
      },
      body: JSON.stringify({ status: 'suspended' }),
    });
    expect(suspendRes.status).toBe(200);

    const suspendedMe = await app.request('/api/auth/me', {
      headers: { Authorization: `Bearer ${userData.token}` },
    });
    expect(suspendedMe.status).toBe(403);

    const suspendedLogin = await app.request('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workEmail: 'vikram@company.io', password: 'Password123' }),
    });
    expect(suspendedLogin.status).toBe(403);

    // Activity feed records admin actions & login_blocked
    const actRes = await app.request('/api/admin/activity?category=auth', {
      headers: { Authorization: `Bearer ${adminData.token}` },
    });
    expect(actRes.status).toBe(200);
    const actBody = (await actRes.json()) as { items: ActivityLogEntry[] };
    expect(actBody.items.some((a) => a.eventType === 'login_blocked')).toBe(true);

    // Admin can delete non-self user
    const deleteRes = await app.request(`/api/admin/users/${userData.user.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminData.token}` },
    });
    expect(deleteRes.status).toBe(200);
  });

  it('supports analytics, admin user creation/profile edit/bulk actions, and Database Studio API', async () => {
    const { app, userRepository } = makeTestApp();

    const adminSignup = await app.request('/api/auth/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Studio Admin',
        workEmail: 'studio@converza.io',
        companyName: 'Converza',
        phoneNumber: '+91 98000 11111',
        password: 'Password123',
      }),
    });
    const adminData = (await adminSignup.json()) as { user: PublicUser; token: string };
    await userRepository.updateUserRole(adminData.user.id, 'admin');

    // Create user via admin endpoint
    const createRes = await app.request('/api/admin/users', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminData.token}`,
      },
      body: JSON.stringify({
        fullName: 'Neha Ops',
        workEmail: 'neha@client.io',
        companyName: 'Client Co',
        phoneNumber: '+91 98222 33333',
        jobTitle: 'Lead',
        password: 'Password123',
        role: 'user',
      }),
    });
    expect(createRes.status).toBe(201);
    const createdBody = (await createRes.json()) as { user: PublicUser };

    // Update user profile via admin endpoint
    const patchProfile = await app.request(`/api/admin/users/${createdBody.user.id}/profile`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminData.token}`,
      },
      body: JSON.stringify({ fullName: 'Neha Sharma', jobTitle: 'VP Ops' }),
    });
    expect(patchProfile.status).toBe(200);
    const patchedBody = (await patchProfile.json()) as { user: PublicUser };
    expect(patchedBody.user.fullName).toBe('Neha Sharma');

    // Bulk action
    const bulkRes = await app.request('/api/admin/users/bulk', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminData.token}`,
      },
      body: JSON.stringify({ userIds: [createdBody.user.id], action: 'suspend' }),
    });
    expect(bulkRes.status).toBe(200);

    // Analytics endpoint
    const analyticsRes = await app.request('/api/admin/analytics?days=14', {
      headers: { Authorization: `Bearer ${adminData.token}` },
    });
    expect(analyticsRes.status).toBe(200);

    // Database Studio endpoints
    const tablesRes = await app.request('/api/admin/db/tables', {
      headers: { Authorization: `Bearer ${adminData.token}` },
    });
    expect(tablesRes.status).toBe(200);

    const rowsRes = await app.request('/api/admin/db/tables/users/rows', {
      headers: { Authorization: `Bearer ${adminData.token}` },
    });
    expect(rowsRes.status).toBe(200);

    const sqlRes = await app.request('/api/admin/db/query', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminData.token}`,
      },
      body: JSON.stringify({ sql: 'SELECT id, work_email, role FROM users;' }),
    });
    expect(sqlRes.status).toBe(200);
  });

  it('always grants full admin permissions when role is admin even if stored JSON had false values', () => {
    const resolved = resolveUserPermissions('admin', {
      canAccessPortal: true,
      canSubmitInquiries: true,
      canManageUsers: false,
      canManageInquiries: false,
      canViewActivityLogs: false,
      canExportData: false,
    });
    expect(resolved).toEqual({
      canAccessPortal: true,
      canSubmitInquiries: true,
      canManageUsers: true,
      canManageInquiries: true,
      canViewActivityLogs: true,
      canExportData: true,
    });
  });
});
