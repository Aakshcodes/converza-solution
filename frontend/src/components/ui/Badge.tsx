import type { ReactNode } from 'react';

export type BadgeTone = 'neutral' | 'success' | 'warn' | 'error' | 'info' | 'dark';

interface BadgeProps {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
}

export function Badge({ tone = 'neutral', children, className }: BadgeProps) {
  return (
    <span className={['badge', `badge-${tone}`, className].filter(Boolean).join(' ')}>
      {children}
    </span>
  );
}
