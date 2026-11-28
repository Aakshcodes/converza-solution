import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';

interface RevealProps {
  children: ReactNode;
  className?: string;
}

/**
 * Progressive section reveal:
 * - Visible by default during SSR and when JS fails or `prefers-reduced-motion: reduce` is set.
 * - Uses `useLayoutEffect` to mark below-the-fold sections pending before first paint so
 *   there is no visible flash before revealing on scroll.
 */
export function Reveal({ children, className }: RevealProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [state, setState] = useState<'visible' | 'pending'>('visible');

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;

    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || typeof IntersectionObserver === 'undefined') {
      return;
    }

    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.92) {
      return;
    }

    setState('pending');

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setState('visible');
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px -24px 0px' },
    );

    observer.observe(el);

    const safetyTimer = window.setTimeout(() => {
      setState('visible');
      observer.disconnect();
    }, 1800);

    return () => {
      window.clearTimeout(safetyTimer);
      observer.disconnect();
    };
  }, []);

  return (
    <div
      ref={ref}
      data-reveal={state}
      className={['reveal-block', className].filter(Boolean).join(' ')}
    >
      {children}
    </div>
  );
}
