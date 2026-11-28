import type {
  AuthFieldErrors,
  AuthSuccessResponse,
  AuthUser,
  ClientInquiryRecord,
  LoginPayload,
  SignupPayload,
} from './types';

const AUTH_TOKEN_STORAGE_KEY = 'converza-auth-token';

export class AuthRequestError extends Error {
  readonly status: number;
  readonly fieldErrors?: AuthFieldErrors;

  constructor(message: string, status: number, fieldErrors?: AuthFieldErrors) {
    super(message);
    this.name = 'AuthRequestError';
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

export function getApiBaseUrl(): string | null {
  const raw = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim();
  if (raw) return raw.replace(/\/+$/, '');
  if (typeof window !== 'undefined' && import.meta.env.MODE === 'production') {
    const { origin, hostname } = window.location;
    if (hostname.endsWith('.github.io')) {
      return 'https://converza-solutions.converza-agency.workers.dev';
    }
    if (hostname && hostname !== 'localhost' && hostname !== '127.0.0.1') {
      return origin;
    }
  }
  return null;
}

export function getStoredAuthToken(): string | null {
  try {
    return window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredAuthToken(token: string): void {
  try {
    window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

export function clearStoredAuthToken(): void {
  try {
    window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

async function parseErrorBody(
  response: Response,
  fallbackMessage: string,
): Promise<{ message: string; fieldErrors?: AuthFieldErrors }> {
  try {
    const data = (await response.json()) as {
      message?: string;
      fieldErrors?: AuthFieldErrors;
    };
    return {
      message: data.message || fallbackMessage,
      fieldErrors: data.fieldErrors,
    };
  } catch {
    return { message: fallbackMessage };
  }
}

export async function signupUser(payload: SignupPayload): Promise<AuthSuccessResponse> {
  const base = getApiBaseUrl();
  if (!base) {
    throw new AuthRequestError(
      'Workspace authentication is in preview mode during Part A. Live sign-up connects with the backend portal.',
      0,
    );
  }

  let response: Response;
  try {
    response = await fetch(`${base}/api/auth/signup`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new AuthRequestError(
      'Unable to reach the authentication server. Make sure the backend is running and try again.',
      0,
    );
  }

  if (!response.ok) {
    const err = await parseErrorBody(
      response,
      'Could not create your account. Please review your details and try again.',
    );
    throw new AuthRequestError(err.message, response.status, err.fieldErrors);
  }

  const data = (await response.json()) as AuthSuccessResponse;
  if (data.token) {
    setStoredAuthToken(data.token);
  }
  return data;
}

export async function loginUser(payload: LoginPayload): Promise<AuthSuccessResponse> {
  const base = getApiBaseUrl();
  if (!base) {
    throw new AuthRequestError(
      'Workspace authentication is in preview mode during Part A. Live client sign-in connects with the backend portal.',
      0,
    );
  }

  let response: Response;
  try {
    response = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new AuthRequestError(
      'Unable to reach the authentication server. Make sure the backend is running and try again.',
      0,
    );
  }

  if (!response.ok) {
    const err = await parseErrorBody(response, 'Invalid work email or password.');
    throw new AuthRequestError(err.message, response.status, err.fieldErrors);
  }

  const data = (await response.json()) as AuthSuccessResponse;
  if (data.token) {
    setStoredAuthToken(data.token);
  }
  return data;
}

export async function fetchCurrentSession(
  tokenOverride?: string | null,
): Promise<{ user: AuthUser; inquiries: ClientInquiryRecord[] } | null> {
  const base = getApiBaseUrl();
  if (!base) return null;

  const token = tokenOverride ?? getStoredAuthToken();
  if (!token) return null;

  try {
    const response = await fetch(`${base}/api/auth/me`, {
      method: 'GET',
      credentials: 'include',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    if (!response.ok) {
      if (response.status === 401) {
        clearStoredAuthToken();
      }
      return null;
    }
    return (await response.json()) as {
      user: AuthUser;
      inquiries: ClientInquiryRecord[];
    };
  } catch {
    return null;
  }
}

export async function logoutUser(): Promise<void> {
  const base = getApiBaseUrl();
  clearStoredAuthToken();
  if (!base) return;
  try {
    await fetch(`${base}/api/auth/logout`, {
      method: 'POST',
      credentials: 'include',
    });
  } catch {
    // Local token already cleared
  }
}
