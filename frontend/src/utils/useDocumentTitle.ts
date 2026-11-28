import { useEffect } from 'react';

const DEFAULT_TITLE = 'Converza Solutions — Automation & Custom Software Agency';

export function useDocumentTitle(title?: string) {
  useEffect(() => {
    document.title = title ? `${title} — Converza Solutions` : DEFAULT_TITLE;
    return () => {
      document.title = DEFAULT_TITLE;
    };
  }, [title]);
}
