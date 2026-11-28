import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router-dom';

export type ButtonVariant = 'primary' | 'secondary' | 'inverse' | 'ghost';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface SharedStyleProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  children: ReactNode;
}

function buildClassName(
  variant: ButtonVariant,
  size: ButtonSize,
  className?: string,
): string {
  const sizeClass = size === 'md' ? '' : `btn-${size}`;
  return ['btn', `btn-${variant}`, sizeClass, className]
    .filter(Boolean)
    .join(' ');
}

export interface ButtonProps
  extends SharedStyleProps,
    Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  loading?: boolean;
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled,
  className,
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buildClassName(variant, size, className)}
      {...rest}
    >
      {children}
    </button>
  );
}

export interface LinkButtonProps
  extends SharedStyleProps,
    Omit<LinkProps, 'children' | 'className'> {}

export function LinkButton({
  variant = 'secondary',
  size = 'md',
  className,
  children,
  ...rest
}: LinkButtonProps) {
  return (
    <Link className={buildClassName(variant, size, className)} {...rest}>
      {children}
    </Link>
  );
}
