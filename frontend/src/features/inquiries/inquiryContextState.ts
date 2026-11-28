import { createContext, useContext } from 'react';
import type { ServiceSlug } from '../../content/services';
import type { AuthUser } from '../auth/types';
import type {
  HELP_ME_CHOOSE_VALUE,
  InquiryDraft,
  InquiryServiceChoice,
} from './types';

export interface OpenInquiryOptions {
  service?: InquiryServiceChoice;
  triggerElement?: HTMLElement | null;
}

export interface InquiryContextValue {
  isOpen: boolean;
  draft: InquiryDraft;
  openInquiry: (options?: OpenInquiryOptions) => void;
  closeInquiry: () => void;
  updateDraft: (patch: Partial<InquiryDraft>) => void;
  setService: (service: ServiceSlug | typeof HELP_ME_CHOOSE_VALUE) => void;
  resetDraft: () => void;
  applyUserProfile: (user?: AuthUser | null, options?: { overwrite?: boolean }) => void;
}

export const InquiryContext = createContext<InquiryContextValue | undefined>(undefined);

export function useInquiry(): InquiryContextValue {
  const ctx = useContext(InquiryContext);
  if (!ctx) {
    throw new Error('useInquiry must be used within an InquiryProvider');
  }
  return ctx;
}
