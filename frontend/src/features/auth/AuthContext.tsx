import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  fetchCurrentSession,
  getApiBaseUrl,
  getStoredAuthToken,
  loginUser,
  logoutUser,
  signupUser,
} from './authApi';
import { AuthContext, type AuthContextValue } from './authContextState';
import type {
  AuthUser,
  ClientInquiryRecord,
  LoginPayload,
  SignupPayload,
} from './types';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [inquiries, setInquiries] = useState<ClientInquiryRecord[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(() =>
    Boolean(getApiBaseUrl() && getStoredAuthToken()),
  );

  const isBackendReady = Boolean(getApiBaseUrl());

  const refreshSession = useCallback(async () => {
    const session = await fetchCurrentSession();
    if (session) {
      setUser(session.user);
      setInquiries(session.inquiries);
    } else {
      setUser(null);
      setInquiries([]);
    }
  }, []);

  useEffect(() => {
    if (!isBackendReady || !getStoredAuthToken()) {
      setIsLoading(false);
      return;
    }

    let cancelled = false;
    void fetchCurrentSession().then((session) => {
      if (cancelled) return;
      if (session) {
        setUser(session.user);
        setInquiries(session.inquiries);
      }
      setIsLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [isBackendReady]);

  const login = useCallback(async (payload: LoginPayload): Promise<AuthUser> => {
    const data = await loginUser(payload);
    setUser(data.user);
    setInquiries(data.inquiries ?? []);
    return data.user;
  }, []);

  const signup = useCallback(async (payload: SignupPayload): Promise<AuthUser> => {
    const data = await signupUser(payload);
    setUser(data.user);
    setInquiries(data.inquiries ?? []);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    await logoutUser();
    setUser(null);
    setInquiries([]);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      inquiries,
      isLoading,
      isBackendReady,
      login,
      signup,
      logout,
      refreshSession,
    }),
    [user, inquiries, isLoading, isBackendReady, login, signup, logout, refreshSession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
