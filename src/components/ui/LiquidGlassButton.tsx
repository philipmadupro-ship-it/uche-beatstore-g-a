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
      className={`
        relative inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap
        ${CONTROL_CLASSES[size]} rounded-full
        backdrop-blur-md
        bg-transparent hover:bg-white/[0.05] focus-visible:ring-2 focus-visible:ring-white/70
        border border-white/20 hover:border-white/40
        shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12),_0_2px_6px_rgba(0,0,0,0.15)]
        text-white [font-family:system-ui,sans-serif] font-semibold tracking-normal
        transition-all duration-200 ease-out
        active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed
        ${active ? 'bg-white/15 border-white/30 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.25),_0_0_12px_rgba(255,255,255,0.08)] font-bold text-white' : ''}
        ${className}
      `}
    >
      <div className="relative z-10 flex items-center justify-center gap-1.5">
        {children}
      </div>
      {/* Crisp top rim shine for liquid glass feel */}
      <div className="absolute inset-x-3 top-0 h-[1px] bg-gradient-to-r from-transparent via-white/30 to-transparent pointer-events-none" />
      {/* Specular highlight at the top */}
      <div className="absolute top-0 left-0 right-0 h-1/2 bg-gradient-to-b from-white/[0.025] to-transparent pointer-events-none rounded-t-full" />
    </button>
  );
}

