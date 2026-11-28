import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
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

const INITIAL_DRAFT: InquiryDraft = {
  service: HELP_ME_CHOOSE_VALUE,
  contactNumber: '',
  workEmail: '',
  companyName: '',
  message: '',
};

export function InquiryProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [draft, setDraft] = useState<InquiryDraft>(INITIAL_DRAFT);
  const lastTriggerRef = useRef<HTMLElement | null>(null);

  const openInquiry = useCallback((options?: OpenInquiryOptions) => {
    const activeEl =
      options?.triggerElement ??
      (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    lastTriggerRef.current = activeEl;

    const chosenService = options?.service ?? HELP_ME_CHOOSE_VALUE;
    setDraft((prev) => ({
      ...prev,
      service: chosenService,
    }));
    setIsOpen(true);
  }, []);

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
    }),
    [isOpen, draft, openInquiry, closeInquiry, updateDraft, setService, resetDraft],
  );

  return <InquiryContext.Provider value={value}>{children}</InquiryContext.Provider>;
}
