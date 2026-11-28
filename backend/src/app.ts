import crypto from 'node:crypto';
import { Hono, type Context } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { cors } from 'hono/cors';
import {
  ACTIVITY_CATEGORIES,
  type ActivityCategory,
  type ActivityRepository,
  type RecordActivityInput,
} from './activity/repository.js';
import { hashPassword, verifyPassword } from './auth/password.js';
import {
  PERMISSION_KEYS,
  USER_ROLES,
  USER_STATUSES,
  type PublicUser,
  type UserPermissions,
  type UserRepository,
  type UserRole,
  type UserStatus,
} from './auth/repository.js';
import { signSessionToken, verifySessionToken } from './auth/token.js';
import { validateLoginPayload, validateSignupPayload } from './auth/validation.js';
import type { InquiryRepository } from './inquiries/repository.js';
import {
  INQUIRY_STATUSES,
  validateInquiryPayload,
  type InquiryStatus,
} from './inquiries/validation.js';
import { createRateLimiter } from './middleware/rateLimit.js';
import type { InquiryNotifier } from './notifications/email.js';

export interface AppDependencies {
  repository: InquiryRepository;
  userRepository: UserRepository;
  activityRepository?: ActivityRepository;
  checkHealth: () => Promise<boolean>;
  notifyInquiry?: InquiryNotifier;
  corsOrigins: string[];
  adminApiKey?: string;
  authSecret: string;
  authTokenTtlDays: number;
  isProduction?: boolean;
  rateLimitWindowMs: number;
  rateLimitMax: number;
}

function createNoopActivityRepository(): ActivityRepository {
  return {
    async record(input) {
      return {
        id: `act_noop_${Date.now()}`,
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
    },
    async list() {
      return [];
    },
    async getOverview() {
      return {
        totalUsers: 0,
        activeUsersCount: 0,
        suspendedUsersCount: 0,
        adminUsersCount: 0,
        onlineNowCount: 0,
        activeUsers24h: 0,
        totalInquiries: 0,
        pendingInquiriesCount: 0,
        totalEvents24h: 0,
        pageViews24h: 0,
        failedLogins24h: 0,
        inquiries24h: 0,
        topPaths: [],
        categoryBreakdown: [],
      };
    },
  };
}

function extractClientMeta(c: Context): { ipAddress: string; userAgent: string | null } {
  const forwarded = c.req.header('x-forwarded-for')?.split(',')[0]?.trim();
  const realIp = c.req.header('x-real-ip')?.trim();
  const ipAddress = forwarded || realIp || 'local';
  const rawUa = c.req.header('user-agent')?.trim();
  return {
    ipAddress: ipAddress.slice(0, 100),
    userAgent: rawUa ? rawUa.slice(0, 260) : null,
  };
}

const SESSION_COOKIE_NAME = 'converza_session';

function isAuthorizedAdmin(c: Context, expectedKey?: string): boolean {
  if (!expectedKey || expectedKey.trim().length === 0) return false;
  const headerKey = c.req.header('x-api-key')?.trim();
  const authHeader = c.req.header('authorization');
  const bearerKey = authHeader?.startsWith('Bearer ')
    ? authHeader.slice('Bearer '.length).trim()
    : undefined;

  const provided = headerKey || bearerKey;
  if (!provided) return false;

  const expectedBuf = Buffer.from(expectedKey);
  const providedBuf = Buffer.from(provided);
  if (expectedBuf.length !== providedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

function extractSessionToken(c: Context): string | undefined {
  const authHeader = c.req.header('authorization');
  if (authHeader?.startsWith('Bearer ')) {
    const token = authHeader.slice('Bearer '.length).trim();
    if (token) return token;
  }
  return getCookie(c, SESSION_COOKIE_NAME);
}

function isSecureRequest(c: Context, isProduction?: boolean): boolean {
  if (!isProduction) return false;
  const proto = c.req.header('x-forwarded-proto');
  return proto === 'https' || c.req.url.startsWith('https://');
}

async function resolveSessionUser(
  c: Context,
  deps: Pick<AppDependencies, 'authSecret' | 'userRepository'>,
): Promise<
  | { ok: true; user: PublicUser }
  | { ok: false; status: 401 | 403; message: string }
> {
  const token = extractSessionToken(c);
  if (!token) {
    return { ok: false, status: 401, message: 'Not authenticated' };
  }

  const payload = verifySessionToken(token, deps.authSecret);
  if (!payload) {
    return { ok: false, status: 401, message: 'Session expired or invalid' };
  }

  const user = await deps.userRepository.findById(payload.sub);
  if (!user) {
    return { ok: false, status: 401, message: 'Account not found' };
  }
  if (user.status === 'suspended' || !user.permissions.canAccessPortal) {
    return {
      ok: false,
      status: 403,
      message: 'Your account access has been restricted by an administrator.',
    };
  }

  return { ok: true, user };
}

async function requireAdminSession(
  c: Context,
  deps: Pick<AppDependencies, 'authSecret' | 'userRepository'>,
  requiredPermission?: keyof UserPermissions,
): Promise<
  | { ok: true; user: PublicUser }
  | { ok: false; status: 401 | 403; message: string }
> {
  const session = await resolveSessionUser(c, deps);
  if (!session.ok) return session;
  if (session.user.role !== 'admin') {
    return { ok: false, status: 403, message: 'Admin access required.' };
  }
  if (requiredPermission && !session.user.permissions[requiredPermission]) {
    return {
      ok: false,
      status: 403,
      message: `Missing required admin permission (${requiredPermission}).`,
    };
  }
  return session;
}

export function createApp(deps: AppDependencies) {
  const app = new Hono();
  const activityRepo = deps.activityRepository ?? createNoopActivityRepository();

  const logActivitySafe = async (input: RecordActivityInput) => {
    try {
      await activityRepo.record(input);
    } catch (err) {
      console.error('Activity log write skipped:', err instanceof Error ? err.message : err);
    }
  };

  app.onError((err, c) => {
    console.error('Unhandled backend error:', err instanceof Error ? err.message : err);
    return c.json({ message: 'Internal server error. Please try again.' }, 500);
  });

  app.use(
    '/api/*',
    cors({
      origin: (origin) => {
        if (!origin) return deps.corsOrigins[0] ?? '*';
        if (deps.corsOrigins.includes('*') || deps.corsOrigins.includes(origin)) {
          return origin;
        }
        return '';
      },
      credentials: true,
      allowMethods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
      allowHeaders: ['Content-Type', 'Authorization', 'x-api-key'],
      maxAge: 86400,
    }),
  );

  app.get('/health', async (c) => {
    try {
      const ok = await deps.checkHealth();
      if (!ok) {
        return c.json({ ok: false, database: 'unreachable' }, 503);
      }
      return c.json({
        ok: true,
        database: 'connected',
        timestamp: new Date().toISOString(),
      });
    } catch {
      return c.json({ ok: false, database: 'unreachable' }, 503);
    }
  });

  const authLimiter = createRateLimiter({
    windowMs: deps.rateLimitWindowMs,
    maxRequests: deps.rateLimitMax,
  });

  app.post('/api/auth/signup', authLimiter, async (c) => {
    let body: unknown;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ message: 'Invalid JSON request body.' }, 400);
    }

    const validated = validateSignupPayload(body);
    if (!validated.ok) {
      return c.json(
        {
          message: 'Please review the highlighted fields before creating your account.',
          fieldErrors: validated.fieldErrors,
        },
        400,
      );
    }

    try {
      const existing = await deps.userRepository.findByEmail(validated.data.workEmail);
      if (existing) {
        return c.json(
          {
            message: 'An account with this work email already exists. Try signing in instead.',
            fieldErrors: {
              workEmail: 'This email is already registered.',
            },
          },
          409,
        );
      }

      const passwordHash = hashPassword(validated.data.password);
      const user = await deps.userRepository.create({
        fullName: validated.data.fullName,
        workEmail: validated.data.workEmail,
        companyName: validated.data.companyName,
        phoneNumber: validated.data.phoneNumber,
        jobTitle: validated.data.jobTitle,
        passwordHash,
      });

      const clientMeta = extractClientMeta(c);
      await deps.userRepository.touchLastVisit(user.id, {
        ...clientMeta,
        path: '/signup',
        incrementVisit: false,
      });

      const token = signSessionToken(user, deps.authSecret, deps.authTokenTtlDays);
      const secure = isSecureRequest(c, deps.isProduction);
      setCookie(c, SESSION_COOKIE_NAME, token, {
        httpOnly: true,
        sameSite: secure ? 'None' : 'Lax',
        path: '/',
        secure,
        maxAge: deps.authTokenTtlDays * 24 * 60 * 60,
      });

      await logActivitySafe({
        userId: user.id,
        actorEmail: user.workEmail,
        actorName: user.fullName,
        eventType: 'signup',
        category: 'auth',
        path: '/signup',
        summary: `New account created (${user.companyName})`,
        metadata: { companyName: user.companyName, jobTitle: user.jobTitle },
        ...clientMeta,
      });

      const inquiries = await deps.userRepository.listInquiriesForEmail(user.workEmail);
      return c.json({ user, token, inquiries }, 201);
    } catch (error) {
      console.error(
        'Failed to create user:',
        error instanceof Error ? error.message : 'Unknown error',
      );
      return c.json(
        { message: 'Unable to create your account right now. Please try again.' },
        500,
      );
    }
  });

  app.post('/api/auth/login', authLimiter, async (c) => {
    let body: unknown;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ message: 'Invalid JSON request body.' }, 400);
    }

    const validated = validateLoginPayload(body);
    if (!validated.ok) {
      return c.json(
        {
          message: 'Enter a valid email address and password.',
          fieldErrors: validated.fieldErrors,
        },
        400,
      );
    }

    try {
      const clientMeta = extractClientMeta(c);
      const existing = await deps.userRepository.findByEmail(validated.data.workEmail);
      if (!existing || !verifyPassword(validated.data.password, existing.passwordHash)) {
        await logActivitySafe({
          userId: existing?.id ?? null,
          actorEmail: validated.data.workEmail,
          actorName: existing?.fullName ?? null,
          eventType: 'login_failed',
          category: 'auth',
          path: '/login',
          summary: `Failed sign-in attempt for ${validated.data.workEmail}`,
          metadata: { reason: existing ? 'invalid_password' : 'unknown_email' },
          ...clientMeta,
        });
        return c.json({ message: 'Invalid work email or password.' }, 401);
      }

      if (existing.status === 'suspended' || !existing.permissions.canAccessPortal) {
        await logActivitySafe({
          userId: existing.id,
          actorEmail: existing.workEmail,
          actorName: existing.fullName,
          eventType: 'login_blocked',
          category: 'auth',
          path: '/login',
          summary: `Blocked sign-in for suspended/restricted user ${existing.workEmail}`,
          metadata: { status: existing.status },
          ...clientMeta,
        });
        return c.json(
          { message: 'Your account has been suspended or restricted by an administrator.' },
          403,
        );
      }

      await deps.userRepository.touchLastLogin(existing.id, {
        ...clientMeta,
        path: '/login',
      });
      const { passwordHash: _ignored, ...rawPublicUser } = existing;
      void _ignored;
      const nowIso = new Date().toISOString();
      const publicUser: PublicUser = {
        ...rawPublicUser,
        lastLoginAt: nowIso,
        lastVisitAt: nowIso,
        lastIp: clientMeta.ipAddress,
        lastUserAgent: clientMeta.userAgent,
        lastPath: '/login',
        visitCount: (rawPublicUser.visitCount ?? 0) + 1,
      };

      const token = signSessionToken(publicUser, deps.authSecret, deps.authTokenTtlDays);
      const secure = isSecureRequest(c, deps.isProduction);
      setCookie(c, SESSION_COOKIE_NAME, token, {
        httpOnly: true,
        sameSite: secure ? 'None' : 'Lax',
        path: '/',
        secure,
        maxAge: deps.authTokenTtlDays * 24 * 60 * 60,
      });

      await logActivitySafe({
        userId: publicUser.id,
        actorEmail: publicUser.workEmail,
        actorName: publicUser.fullName,
        eventType: 'login',
        category: 'auth',
        path: '/login',
        summary: `Signed in (${publicUser.role})`,
        metadata: { role: publicUser.role },
        ...clientMeta,
      });

      const inquiries = await deps.userRepository.listInquiriesForEmail(publicUser.workEmail);
      return c.json({ user: publicUser, token, inquiries }, 200);
    } catch (error) {
      console.error(
        'Failed to sign in:',
        error instanceof Error ? error.message : 'Unknown error',
      );
      return c.json(
        { message: 'Unable to sign in right now. Please try again.' },
        500,
      );
    }
  });

  app.get('/api/auth/me', async (c) => {
    try {
      const session = await resolveSessionUser(c, deps);
      if (!session.ok) {
        return c.json({ message: session.message }, session.status);
      }

      const clientMeta = extractClientMeta(c);
      await deps.userRepository.touchLastVisit(session.user.id, clientMeta);
      const user: PublicUser = {
        ...session.user,
        lastVisitAt: new Date().toISOString(),
        lastIp: clientMeta.ipAddress,
        lastUserAgent: clientMeta.userAgent,
      };
      const inquiries = await deps.userRepository.listInquiriesForEmail(user.workEmail);
      return c.json({ user, inquiries }, 200);
    } catch (error) {
      console.error(
        'Failed to load session:',
        error instanceof Error ? error.message : 'Unknown error',
      );
      return c.json({ message: 'Unable to verify session right now.' }, 500);
    }
  });

  app.post('/api/auth/logout', async (c) => {
    const session = await resolveSessionUser(c, deps).catch(() => null);
    if (session && session.ok) {
      await logActivitySafe({
        userId: session.user.id,
        actorEmail: session.user.workEmail,
        actorName: session.user.fullName,
        eventType: 'logout',
        category: 'auth',
        path: '/login',
        summary: 'Signed out of workspace',
        ...extractClientMeta(c),
      });
    }
    deleteCookie(c, SESSION_COOKIE_NAME, { path: '/' });
    return c.json({ ok: true }, 200);
  });

  const inquiryLimiter = createRateLimiter({
    windowMs: deps.rateLimitWindowMs,
    maxRequests: deps.rateLimitMax,
  });

  app.post('/api/inquiries', inquiryLimiter, async (c) => {
    let body: unknown;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ message: 'Invalid JSON request body.' }, 400);
    }

    const validated = validateInquiryPayload(body);
    if (!validated.ok) {
      return c.json(
        {
          message: 'Validation failed',
          fieldErrors: validated.fieldErrors,
        },
        400,
      );
    }

    try {
      const sessionCheck = extractSessionToken(c)
        ? await resolveSessionUser(c, deps)
        : null;
      if (sessionCheck && !sessionCheck.ok && sessionCheck.status === 403) {
        return c.json({ message: sessionCheck.message }, 403);
      }
      const actorUser = sessionCheck && sessionCheck.ok ? sessionCheck.user : null;
      if (actorUser && !actorUser.permissions.canSubmitInquiries) {
        return c.json(
          { message: 'Inquiry submission has been restricted on your account.' },
          403,
        );
      }

      const saved = await deps.repository.create(validated.data);

      await logActivitySafe({
        userId: actorUser?.id ?? null,
        actorEmail: actorUser?.workEmail ?? saved.workEmail,
        actorName: actorUser?.fullName ?? saved.companyName,
        eventType: 'inquiry_submitted',
        category: 'inquiry',
        path: saved.sourcePath,
        summary: `Submitted inquiry for ${saved.serviceName} (${saved.companyName})`,
        metadata: {
          inquiryId: saved.id,
          serviceSlug: saved.serviceSlug,
          serviceName: saved.serviceName,
          companyName: saved.companyName,
        },
        ...extractClientMeta(c),
      });

      let emailStatus = saved.emailStatus;
      if (deps.notifyInquiry) {
        try {
          const delivery = await deps.notifyInquiry(saved);
          emailStatus = delivery.status;
          await deps.repository.updateEmailDelivery(saved.id, {
            status: delivery.status,
            error: delivery.error ?? null,
          });
          if (delivery.status === 'failed') {
            console.error(
              `[Converza Email] Delivery failed for inquiry ${saved.id}:`,
              delivery.error,
            );
          }
        } catch (emailErr) {
          emailStatus = 'failed';
          const msg = emailErr instanceof Error ? emailErr.message : 'Unexpected email error';
          await deps.repository.updateEmailDelivery(saved.id, {
            status: 'failed',
            error: msg,
          });
          console.error(`[Converza Email] Unexpected error for inquiry ${saved.id}:`, msg);
        }
      }

      return c.json(
        {
          id: saved.id,
          status: saved.status,
          receivedAt: saved.createdAt,
          emailStatus,
        },
        201,
      );
    } catch (error) {
      console.error(
        'Failed to store inquiry:',
        error instanceof Error ? error.message : 'Unknown error',
      );
      return c.json(
        {
          message:
            'We could not record your inquiry right now. Your entered details remain preserved—please retry.',
        },
        500,
      );
    }
  });

  app.get('/api/inquiries', async (c) => {
    const hasApiKey = isAuthorizedAdmin(c, deps.adminApiKey);
    if (!hasApiKey) {
      const adminCheck = await requireAdminSession(c, deps);
      if (!adminCheck.ok) {
        return c.json({ message: adminCheck.message }, adminCheck.status);
      }
    }

    try {
      const rawLimit = Number(c.req.query('limit') ?? '50');
      const limit = Number.isFinite(rawLimit) ? rawLimit : 50;
      const rawStatus = c.req.query('status');
      const status =
        rawStatus && INQUIRY_STATUSES.includes(rawStatus as InquiryStatus)
          ? (rawStatus as InquiryStatus)
          : undefined;

      const items = await deps.repository.list({ limit, status });
      return c.json({ items, count: items.length });
    } catch (error) {
      console.error(
        'Failed to list inquiries:',
        error instanceof Error ? error.message : 'Unknown error',
      );
      return c.json({ message: 'Unable to load inquiries right now.' }, 500);
    }
  });

  app.patch('/api/inquiries/:id', async (c) => {
    const hasApiKey = isAuthorizedAdmin(c, deps.adminApiKey);
    if (!hasApiKey) {
      const adminCheck = await requireAdminSession(c, deps);
      if (!adminCheck.ok) {
        return c.json({ message: adminCheck.message }, adminCheck.status);
      }
    }

    let body: { status?: unknown };
    try {
      body = (await c.req.json()) as { status?: unknown };
    } catch {
      return c.json({ message: 'Invalid JSON request body.' }, 400);
    }

    if (
      typeof body.status !== 'string' ||
      !INQUIRY_STATUSES.includes(body.status as InquiryStatus)
    ) {
      return c.json(
        {
          message: `Invalid status. Allowed values: ${INQUIRY_STATUSES.join(', ')}.`,
        },
        400,
      );
    }

    try {
      const updated = await deps.repository.updateStatus(
        c.req.param('id'),
        body.status as InquiryStatus,
      );
      if (!updated) {
        return c.json({ message: 'Inquiry not found.' }, 404);
      }

      return c.json(updated);
    } catch (error) {
      console.error(
        'Failed to update inquiry status:',
        error instanceof Error ? error.message : 'Unknown error',
      );
      return c.json({ message: 'Unable to update inquiry status right now.' }, 500);
    }
  });

  /* Client & Visitor Telemetry Tracking */
  const telemetryLimiter = createRateLimiter({
    windowMs: deps.rateLimitWindowMs,
    maxRequests: Math.max(deps.rateLimitMax * 6, 120),
  });

  app.post('/api/activity/track', telemetryLimiter, async (c) => {
    let body: unknown;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ message: 'Invalid JSON request body.' }, 400);
    }

    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return c.json({ message: 'Payload must be a JSON object.' }, 400);
    }

    const rec = body as Record<string, unknown>;
    const eventType =
      typeof rec.eventType === 'string' && rec.eventType.trim()
        ? rec.eventType.trim().slice(0, 80)
        : 'page_view';
    const rawCat = typeof rec.category === 'string' ? rec.category.trim() : 'navigation';
    const category: ActivityCategory = ACTIVITY_CATEGORIES.includes(rawCat as ActivityCategory)
      ? (rawCat as ActivityCategory)
      : 'navigation';
    const rawPath = typeof rec.path === 'string' && rec.path.startsWith('/') ? rec.path : '/';
    const path = rawPath.slice(0, 200);
    const summary =
      typeof rec.summary === 'string' && rec.summary.trim()
        ? rec.summary.trim().slice(0, 300)
        : `Visited ${path}`;
    const sessionId =
      typeof rec.sessionId === 'string' && rec.sessionId.trim()
        ? rec.sessionId.trim().slice(0, 80)
        : null;
    const metadata =
      rec.metadata && typeof rec.metadata === 'object' && !Array.isArray(rec.metadata)
        ? (rec.metadata as Record<string, unknown>)
        : {};

    const clientMeta = extractClientMeta(c);
    let actorUser: PublicUser | null = null;
    if (extractSessionToken(c)) {
      const session = await resolveSessionUser(c, deps).catch(() => null);
      if (session && session.ok) {
        actorUser = session.user;
        await deps.userRepository.touchLastVisit(actorUser.id, {
          ...clientMeta,
          path,
          incrementVisit: eventType === 'page_view',
        });
      }
    }

    await logActivitySafe({
      userId: actorUser?.id ?? null,
      actorEmail: actorUser?.workEmail ?? null,
      actorName: actorUser?.fullName ?? null,
      eventType,
      category,
      path,
      summary,
      metadata,
      sessionId,
      ...clientMeta,
    });

    return c.json({ ok: true }, 202);
  });

  /* Admin Panel Endpoints — accessible strictly to DB-verified active admin users */
  app.get('/api/admin/overview', async (c) => {
    try {
      const adminCheck = await requireAdminSession(c, deps);
      if (!adminCheck.ok) {
        return c.json({ message: adminCheck.message }, adminCheck.status);
      }
      const overview = await activityRepo.getOverview();
      return c.json({ overview }, 200);
    } catch (error) {
      console.error(
        'Failed to load admin overview:',
        error instanceof Error ? error.message : 'Unknown error',
      );
      return c.json({ message: 'Unable to load monitoring overview right now.' }, 500);
    }
  });

  app.get('/api/admin/activity', async (c) => {
    try {
      const adminCheck = await requireAdminSession(c, deps, 'canViewActivityLogs');
      if (!adminCheck.ok) {
        return c.json({ message: adminCheck.message }, adminCheck.status);
      }

      const rawLimit = Number(c.req.query('limit') ?? '150');
      const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(rawLimit, 1), 400) : 150;
      const rawCategory = c.req.query('category');
      const category =
        rawCategory && ACTIVITY_CATEGORIES.includes(rawCategory as ActivityCategory)
          ? (rawCategory as ActivityCategory)
          : undefined;
      const eventType = c.req.query('eventType')?.trim() || undefined;
      const userId = c.req.query('userId')?.trim() || undefined;
      const search = c.req.query('search')?.trim() || undefined;

      const items = await activityRepo.list({
        limit,
        category,
        eventType,
        userId,
        search,
      });
      return c.json({ items, count: items.length }, 200);
    } catch (error) {
      console.error(
        'Failed to load activity logs:',
        error instanceof Error ? error.message : 'Unknown error',
      );
      return c.json({ message: 'Unable to load activity logs right now.' }, 500);
    }
  });

  app.get('/api/admin/users', async (c) => {
    try {
      const adminCheck = await requireAdminSession(c, deps);
      if (!adminCheck.ok) {
        return c.json({ message: adminCheck.message }, adminCheck.status);
      }

      const users = await deps.userRepository.listAllUsers();
      return c.json({ users, count: users.length }, 200);
    } catch (error) {
      console.error(
        'Failed to list users for admin:',
        error instanceof Error ? error.message : 'Unknown error',
      );
      return c.json({ message: 'Unable to load users right now.' }, 500);
    }
  });

  app.get('/api/admin/users/:id/activity', async (c) => {
    try {
      const adminCheck = await requireAdminSession(c, deps, 'canViewActivityLogs');
      if (!adminCheck.ok) {
        return c.json({ message: adminCheck.message }, adminCheck.status);
      }

      const targetId = c.req.param('id');
      const targetUser = await deps.userRepository.findById(targetId);
      if (!targetUser) {
        return c.json({ message: 'User not found.' }, 404);
      }

      const [inquiries, activities] = await Promise.all([
        deps.userRepository.listInquiriesForEmail(targetUser.workEmail),
        activityRepo.list({ userId: targetId, limit: 150 }),
      ]);

      return c.json({ user: targetUser, inquiries, activities }, 200);
    } catch (error) {
      console.error(
        'Failed to inspect user activity:',
        error instanceof Error ? error.message : 'Unknown error',
      );
      return c.json({ message: 'Unable to inspect user activity right now.' }, 500);
    }
  });

  app.patch('/api/admin/users/:id/role', async (c) => {
    try {
      const adminCheck = await requireAdminSession(c, deps, 'canManageUsers');
      if (!adminCheck.ok) {
        return c.json({ message: adminCheck.message }, adminCheck.status);
      }

      let body: { role?: unknown };
      try {
        body = (await c.req.json()) as { role?: unknown };
      } catch {
        return c.json({ message: 'Invalid JSON request body.' }, 400);
      }

      if (typeof body.role !== 'string' || !USER_ROLES.includes(body.role as UserRole)) {
        return c.json(
          { message: `Invalid role. Allowed values: ${USER_ROLES.join(', ')}.` },
          400,
        );
      }

      const targetId = c.req.param('id');
      const nextRole = body.role as UserRole;
      if (targetId === adminCheck.user.id && nextRole !== 'admin') {
        return c.json(
          { message: 'You cannot remove your own admin access from this panel.' },
          400,
        );
      }

      const updated = await deps.userRepository.updateUserRole(targetId, nextRole);
      if (!updated) {
        return c.json({ message: 'User not found.' }, 404);
      }

      await logActivitySafe({
        userId: adminCheck.user.id,
        actorEmail: adminCheck.user.workEmail,
        actorName: adminCheck.user.fullName,
        eventType: 'role_changed',
        category: 'admin',
        path: '/admin',
        summary: `Changed role of ${updated.workEmail} to ${nextRole}`,
        metadata: { targetUserId: updated.id, targetEmail: updated.workEmail, nextRole },
        ...extractClientMeta(c),
      });

      return c.json({ user: updated }, 200);
    } catch (error) {
      console.error(
        'Failed to update user role:',
        error instanceof Error ? error.message : 'Unknown error',
      );
      return c.json({ message: 'Unable to update user role right now.' }, 500);
    }
  });

  app.patch('/api/admin/users/:id/access', async (c) => {
    try {
      const adminCheck = await requireAdminSession(c, deps, 'canManageUsers');
      if (!adminCheck.ok) {
        return c.json({ message: adminCheck.message }, adminCheck.status);
      }

      let body: { status?: unknown; permissions?: unknown; adminNotes?: unknown };
      try {
        body = (await c.req.json()) as {
          status?: unknown;
          permissions?: unknown;
          adminNotes?: unknown;
        };
      } catch {
        return c.json({ message: 'Invalid JSON request body.' }, 400);
      }

      const targetId = c.req.param('id');
      let nextStatus: UserStatus | undefined;
      if (body.status !== undefined) {
        if (
          typeof body.status !== 'string' ||
          !USER_STATUSES.includes(body.status as UserStatus)
        ) {
          return c.json(
            { message: `Invalid status. Allowed values: ${USER_STATUSES.join(', ')}.` },
            400,
          );
        }
        nextStatus = body.status as UserStatus;
        if (targetId === adminCheck.user.id && nextStatus === 'suspended') {
          return c.json({ message: 'You cannot suspend your own active admin account.' }, 400);
        }
      }

      let nextPermissions: Partial<UserPermissions> | undefined;
      if (body.permissions !== undefined) {
        if (!body.permissions || typeof body.permissions !== 'object' || Array.isArray(body.permissions)) {
          return c.json({ message: 'Permissions must be an object.' }, 400);
        }
        const rawPerms = body.permissions as Record<string, unknown>;
        nextPermissions = {};
        for (const key of PERMISSION_KEYS) {
          if (typeof rawPerms[key] === 'boolean') {
            nextPermissions[key] = rawPerms[key];
          }
        }
        if (targetId === adminCheck.user.id && nextPermissions.canManageUsers === false) {
          return c.json(
            { message: 'You cannot revoke user management permission from your own account.' },
            400,
          );
        }
      }

      const adminNotes =
        typeof body.adminNotes === 'string' ? body.adminNotes : undefined;

      const updated = await deps.userRepository.updateAccessControl(targetId, {
        status: nextStatus,
        permissions: nextPermissions,
        adminNotes,
      });
      if (!updated) {
        return c.json({ message: 'User not found.' }, 404);
      }

      await logActivitySafe({
        userId: adminCheck.user.id,
        actorEmail: adminCheck.user.workEmail,
        actorName: adminCheck.user.fullName,
        eventType: 'access_changed',
        category: 'admin',
        path: '/admin',
        summary: `Updated access control for ${updated.workEmail} (${updated.status})`,
        metadata: {
          targetUserId: updated.id,
          targetEmail: updated.workEmail,
          status: updated.status,
          permissions: updated.permissions,
        },
        ...extractClientMeta(c),
      });

      return c.json({ user: updated }, 200);
    } catch (error) {
      console.error(
        'Failed to update user access control:',
        error instanceof Error ? error.message : 'Unknown error',
      );
      return c.json({ message: 'Unable to update access control right now.' }, 500);
    }
  });

  app.delete('/api/admin/users/:id', async (c) => {
    try {
      const adminCheck = await requireAdminSession(c, deps, 'canManageUsers');
      if (!adminCheck.ok) {
        return c.json({ message: adminCheck.message }, adminCheck.status);
      }

      const targetId = c.req.param('id');
      if (targetId === adminCheck.user.id) {
        return c.json({ message: 'You cannot delete your own active admin account.' }, 400);
      }

      const existing = await deps.userRepository.findById(targetId);
      if (!existing) {
        return c.json({ message: 'User not found.' }, 404);
      }

      const deleted = await deps.userRepository.deleteUser(targetId);
      if (!deleted) {
        return c.json({ message: 'User not found.' }, 404);
      }

      await logActivitySafe({
        userId: adminCheck.user.id,
        actorEmail: adminCheck.user.workEmail,
        actorName: adminCheck.user.fullName,
        eventType: 'user_deleted',
        category: 'admin',
        path: '/admin',
        summary: `Deleted user account ${existing.workEmail}`,
        metadata: { deletedUserId: existing.id, deletedEmail: existing.workEmail },
        ...extractClientMeta(c),
      });

      return c.json({ ok: true, id: targetId }, 200);
    } catch (error) {
      console.error(
        'Failed to delete user:',
        error instanceof Error ? error.message : 'Unknown error',
      );
      return c.json({ message: 'Unable to delete user right now.' }, 500);
    }
  });

  app.get('/api/admin/inquiries', async (c) => {
    try {
      const adminCheck = await requireAdminSession(c, deps, 'canManageInquiries');
      if (!adminCheck.ok) {
        return c.json({ message: adminCheck.message }, adminCheck.status);
      }

      const rawLimit = Number(c.req.query('limit') ?? '200');
      const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(rawLimit, 1), 200) : 200;
      const rawStatus = c.req.query('status');
      const status =
        rawStatus && INQUIRY_STATUSES.includes(rawStatus as InquiryStatus)
          ? (rawStatus as InquiryStatus)
          : undefined;

      const items = await deps.repository.list({ limit, status });
      return c.json({ items, count: items.length }, 200);
    } catch (error) {
      console.error(
        'Failed to list inquiries for admin:',
        error instanceof Error ? error.message : 'Unknown error',
      );
      return c.json({ message: 'Unable to load inquiries right now.' }, 500);
    }
  });

  app.patch('/api/admin/inquiries/:id', async (c) => {
    try {
      const adminCheck = await requireAdminSession(c, deps, 'canManageInquiries');
      if (!adminCheck.ok) {
        return c.json({ message: adminCheck.message }, adminCheck.status);
      }

      let body: { status?: unknown };
      try {
        body = (await c.req.json()) as { status?: unknown };
      } catch {
        return c.json({ message: 'Invalid JSON request body.' }, 400);
      }

      if (
        typeof body.status !== 'string' ||
        !INQUIRY_STATUSES.includes(body.status as InquiryStatus)
      ) {
        return c.json(
          { message: `Invalid status. Allowed values: ${INQUIRY_STATUSES.join(', ')}.` },
          400,
        );
      }

      const updated = await deps.repository.updateStatus(
        c.req.param('id'),
        body.status as InquiryStatus,
      );
      if (!updated) {
        return c.json({ message: 'Inquiry not found.' }, 404);
      }

      await logActivitySafe({
        userId: adminCheck.user.id,
        actorEmail: adminCheck.user.workEmail,
        actorName: adminCheck.user.fullName,
        eventType: 'inquiry_status_changed',
        category: 'admin',
        path: '/admin',
        summary: `Updated inquiry ${updated.id.slice(0, 12)} status to ${updated.status}`,
        metadata: { inquiryId: updated.id, status: updated.status, companyName: updated.companyName },
        ...extractClientMeta(c),
      });

      return c.json({ inquiry: updated }, 200);
    } catch (error) {
      console.error(
        'Failed to update inquiry status from admin:',
        error instanceof Error ? error.message : 'Unknown error',
      );
      return c.json({ message: 'Unable to update inquiry status right now.' }, 500);
    }
  });

  app.delete('/api/admin/inquiries/:id', async (c) => {
    try {
      const adminCheck = await requireAdminSession(c, deps, 'canManageInquiries');
      if (!adminCheck.ok) {
        return c.json({ message: adminCheck.message }, adminCheck.status);
      }

      const id = c.req.param('id');
      const deleted = await deps.repository.deleteById(id);
      if (!deleted) {
        return c.json({ message: 'Inquiry not found.' }, 404);
      }

      await logActivitySafe({
        userId: adminCheck.user.id,
        actorEmail: adminCheck.user.workEmail,
        actorName: adminCheck.user.fullName,
        eventType: 'inquiry_deleted',
        category: 'admin',
        path: '/admin',
        summary: `Deleted inquiry ${id.slice(0, 12)}`,
        metadata: { inquiryId: id },
        ...extractClientMeta(c),
      });

      return c.json({ ok: true, id }, 200);
    } catch (error) {
      console.error(
        'Failed to delete inquiry:',
        error instanceof Error ? error.message : 'Unknown error',
      );
      return c.json({ message: 'Unable to delete inquiry right now.' }, 500);
    }
  });

  return app;
}
