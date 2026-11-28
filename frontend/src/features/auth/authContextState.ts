import { createContext, useContext } from 'react';
import type {
  AuthUser,
  ClientInquiryRecord,
  LoginPayload,
  SignupPayload,
} from './types';

export interface AuthContextValue {
  user: AuthUser | null;
  inquiries: ClientInquiryRecord[];
  isLoading: boolean;
  isBackendReady: boolean;
  login: (payload: LoginPayload) => Promise<AuthUser>;
  signup: (payload: SignupPayload) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}

export function useOptionalAuth(): AuthContextValue | null {
  return useContext(AuthContext);
}
