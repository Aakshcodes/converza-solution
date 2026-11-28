import { getApiBaseUrl, getStoredAuthToken } from '../auth/authApi';
import type { ActivityCategory } from '../auth/types';

const SESSION_STORAGE_KEY = 'converza-visitor-session-id';
let lastTrackedKey = '';
let lastTrackedTime = 0;

function getVisitorSessionId(): string {
  try {
    const existing = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (existing) return existing;
    const created = `sess_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36)}`;
    window.sessionStorage.setItem(SESSION_STORAGE_KEY, created);
    return created;
  } catch {
    return 'sess_ephemeral';
  }
}

export interface TrackActivityPayload {
  eventType: string;
  category?: ActivityCategory;
  path?: string;
  summary: string;
  metadata?: Record<string, unknown>;
}

export function trackActivity(payload: TrackActivityPayload): void {
  const base = getApiBaseUrl();
  if (!base || typeof fetch !== 'function') return;

  const path =
    payload.path ??
    (typeof window !== 'undefined' ? window.location.pathname || '/' : '/');

  // Dedupe rapid duplicate page_view calls (for example React StrictMode mount)
  const dedupeKey = `${payload.eventType}:${path}`;
  const now = Date.now();
  if (payload.eventType === 'page_view' && dedupeKey === lastTrackedKey && now - lastTrackedTime < 900) {
    return;
  }
  lastTrackedKey = dedupeKey;
  lastTrackedTime = now;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  const token = getStoredAuthToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  try {
    void fetch(`${base}/api/activity/track`, {
      method: 'POST',
      credentials: 'include',
      keepalive: true,
      headers,
      body: JSON.stringify({
        eventType: payload.eventType,
        category: payload.category ?? 'navigation',
        path,
        summary: payload.summary,
        sessionId: getVisitorSessionId(),
        metadata: payload.metadata ?? {},
      }),
    }).catch(() => {
      // Telemetry failures must never disrupt UX
    });
  } catch {
    // Ignore network errors
  }
}
