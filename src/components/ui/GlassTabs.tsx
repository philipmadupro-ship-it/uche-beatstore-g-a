'use client';

import type { ReactNode } from 'react';
import styles from './GlassTabs.module.css';

export function GlassTabs<T extends string>({ label, options, value, onChange, render, title, className = '' }: {
  label: string;
  title?: (value: T) => string;
  options: readonly T[];
  value: T | null;
  onChange: (value: T) => void;
  render: (value: T) => ReactNode;
  className?: string;
}) {
  return (
    <div role="group" aria-label={label} className={`${styles.rail} ${className}`}>
      {value !== null && <span aria-hidden className={styles.lens} style={{
        width: `${100 / options.length}%`,
        transform: `translateX(${options.indexOf(value) * 100}%)`,
      }} />}
      {options.map(option => (
        <button key={option} title={title?.(option)} aria-label={title?.(option)} type="button" aria-pressed={option === value}
          className={styles.tab} onClick={() => onChange(option)}>
          {render(option)}
        </button>
      ))}
    </div>
  );
}
