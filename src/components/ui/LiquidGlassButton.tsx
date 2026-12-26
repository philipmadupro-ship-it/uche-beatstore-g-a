import React from 'react';
import { CONTROL_CLASSES } from '@/lib/ui/control-size';

export interface LiquidGlassButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
  active?: boolean;
  /** `sm` (28px, default) for hero/secondary actions, `md` (36px) for a page's primary actions. */
  size?: 'sm' | 'md';
}

export function LiquidGlassButton({ children, active, size = 'sm', className = '', ...props }: LiquidGlassButtonProps) {
  return (
    <button
      {...props}
      data-active={active}
      className={`workspace-pill inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap ${CONTROL_CLASSES[size]} disabled:opacity-40 disabled:cursor-not-allowed ${className}`}
    >
      {children}
    </button>
  );
}
