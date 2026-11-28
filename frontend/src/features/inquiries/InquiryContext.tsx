import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useOptionalAuth } from '../auth/authContextState';
import type { AuthUser } from '../auth/types';
import {
  InquiryContext,
  type InquiryContextValue,
  type OpenInquiryOptions,
} from './inquiryContextState';
import {
  HELP_ME_CHOOSE_VALUE,
  type InquiryDraft,
  type InquiryServiceChoice,
} from './types';
import { resolveServiceChoiceFromPath } from './validation';

const INITIAL_DRAFT: InquiryDraft = {
  service: HELP_ME_CHOOSE_VALUE,
  contactNumber: '',
  workEmail: '',
  companyName: '',
  message: '',
};

export function InquiryProvider({ children }: { children: ReactNode }) {
  const auth = useOptionalAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [draft, setDraft] = useState<InquiryDraft>(INITIAL_DRAFT);
  const lastTriggerRef = useRef<HTMLElement | null>(null);
  const lastSyncedUserIdRef = useRef<string | null>(null);

  // Sync inquiry contact fields whenever the authenticated user changes (e.g., login/signup/logout)
  useEffect(() => {
    const currentUser = auth?.user ?? null;

    if (!currentUser) {
      if (lastSyncedUserIdRef.current !== null) {
        lastSyncedUserIdRef.current = null;
        setDraft((prev) => ({
          ...INITIAL_DRAFT,
          service: prev.service,
        }));
      }
      return;
    }

    if (lastSyncedUserIdRef.current === currentUser.id) {
      return;
    }

    const switchingUsers = lastSyncedUserIdRef.current !== null;
    lastSyncedUserIdRef.current = currentUser.id;

    setDraft((prev) => ({
      ...prev,
      contactNumber: switchingUsers
        ? currentUser.phoneNumber
        : prev.contactNumber || currentUser.phoneNumber,
      workEmail: switchingUsers ? currentUser.workEmail : prev.workEmail || currentUser.workEmail,
      companyName: switchingUsers
        ? currentUser.companyName
        : prev.companyName || currentUser.companyName,
    }));
  }, [auth?.user]);

  const applyUserProfile = useCallback(
    (targetUser?: AuthUser | null, options?: { overwrite?: boolean }) => {
      const profile = targetUser ?? auth?.user ?? null;
      if (!profile) return;
      lastSyncedUserIdRef.current = profile.id;
      const overwrite = options?.overwrite ?? false;
      setDraft((prev) => ({
        ...prev,
        contactNumber: overwrite ? profile.phoneNumber : prev.contactNumber || profile.phoneNumber,
        workEmail: overwrite ? profile.workEmail : prev.workEmail || profile.workEmail,
        companyName: overwrite ? profile.companyName : prev.companyName || profile.companyName,
      }));
    },
    [auth?.user],
  );

  const openInquiry = useCallback(
    (options?: OpenInquiryOptions) => {
      const activeEl =
        options?.triggerElement ??
        (document.activeElement instanceof HTMLElement ? document.activeElement : null);
      lastTriggerRef.current = activeEl;

      const chosenService =
        options?.service ??
        (typeof window !== 'undefined'
          ? resolveServiceChoiceFromPath(window.location.pathname)
          : HELP_ME_CHOOSE_VALUE);
      const signedInUser = auth?.user;
      if (signedInUser) {
        lastSyncedUserIdRef.current = signedInUser.id;
      }

      setDraft((prev) => ({
        ...prev,
        service: chosenService,
        contactNumber: prev.contactNumber || signedInUser?.phoneNumber || '',
        workEmail: prev.workEmail || signedInUser?.workEmail || '',
        companyName: prev.companyName || signedInUser?.companyName || '',
      }));
      setIsOpen(true);
    },
    [auth?.user],
  );

  const closeInquiry = useCallback(() => {
    setIsOpen(false);
    const trigger = lastTriggerRef.current;
    lastTriggerRef.current = null;
    if (trigger && trigger.isConnected) {
      window.requestAnimationFrame(() => {
        if (trigger.isConnected) {
          trigger.focus();
        }
      });
    }
  }, []);

  const updateDraft = useCallback((patch: Partial<InquiryDraft>) => {
    setDraft((prev) => ({ ...prev, ...patch }));
  }, []);

  const setService = useCallback((service: InquiryServiceChoice) => {
    setDraft((prev) => ({ ...prev, service }));
  }, []);

  const resetDraft = useCallback(() => {
    setDraft((prev) => ({
      ...INITIAL_DRAFT,
      service: prev.service,
    }));
  }, []);

  const value = useMemo<InquiryContextValue>(
    () => ({
      isOpen,
      draft,
      openInquiry,
      closeInquiry,
      updateDraft,
      setService,
      resetDraft,
      applyUserProfile,
    }),
    [isOpen, draft, openInquiry, closeInquiry, updateDraft, setService, resetDraft, applyUserProfile],
  );

  return <InquiryContext.Provider value={value}>{children}</InquiryContext.Provider>;
}
