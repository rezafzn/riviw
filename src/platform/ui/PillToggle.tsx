import type { ReactNode } from 'react';
import { tokens } from '../tokens';

export interface PillToggleOption<T extends string> {
  value: T;
  label: string;
  icon?: ReactNode;
}

export interface PillToggleProps<T extends string> {
  options: readonly [PillToggleOption<T>, PillToggleOption<T>];
  value: T;
  onChange: (next: T) => void;
  ariaLabel: string;
}

export function PillToggle<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
}: PillToggleProps<T>) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        height: '32px',
        padding: '3px',
        borderRadius: tokens.radius.card,
        backgroundColor: tokens.colors.surface.muted,
        border: `1px solid ${tokens.colors.border.default}`,
        boxSizing: 'border-box',
      }}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            aria-pressed={active}
            onClick={() => {
              onChange(opt.value);
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: tokens.spacing[1],
              height: '26px',
              paddingLeft: tokens.spacing[2],
              paddingRight: tokens.spacing[2],
              borderRadius: tokens.radius.control,
              border: 'none',
              fontFamily: tokens.fontFamily,
              fontSize: tokens.typeScale.xs.fontSize,
              lineHeight: tokens.typeScale.xs.lineHeight,
              fontWeight: tokens.fontWeight.bold,
              letterSpacing: '0.2px',
              backgroundColor: active ? tokens.colors.surface.white : tokens.colors.border.transparent,
              color: active ? tokens.colors.brand.primary : tokens.colors.text.secondary,
              cursor: 'pointer',
              transition: `background-color ${tokens.motion.fast}, color ${tokens.motion.fast}`,
            }}
          >
            {opt.icon}
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
