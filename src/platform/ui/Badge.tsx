import type { ReactNode } from 'react';
import { tokens } from '../tokens';

export type BadgeVariant = 'neutral' | 'mint' | 'risk' | 'brand';

export interface BadgeProps {
  variant?: BadgeVariant;
  children: ReactNode;
}

const badgeStyles: Record<BadgeVariant, { background: string; color: string; border: string }> = {
  neutral: {
    background: tokens.colors.surface.muted,
    color: tokens.colors.text.secondary,
    border: `1px solid ${tokens.colors.border.default}`,
  },
  mint: {
    background: tokens.colors.surface.mint,
    color: tokens.colors.brand.inkOnMint,
    border: `1px solid ${tokens.colors.border.transparent}`,
  },
  risk: {
    background: tokens.colors.surface.risk,
    color: tokens.colors.text.risk,
    border: `1px solid ${tokens.colors.border.transparent}`,
  },
  brand: {
    background: tokens.colors.brand.primary,
    color: tokens.colors.text.inverse,
    border: `1px solid ${tokens.colors.brand.primary}`,
  },
};

export function Badge({ variant = 'neutral', children }: BadgeProps) {
  const s = badgeStyles[variant];
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: `${tokens.spacing[1]} ${tokens.spacing[2]}`,
        borderRadius: tokens.radius.pill,
        fontFamily: tokens.fontFamily,
        fontSize: tokens.typeScale.xs.fontSize,
        lineHeight: tokens.typeScale.xs.lineHeight,
        fontWeight: tokens.fontWeight.bold,
        backgroundColor: s.background,
        color: s.color,
        border: s.border,
        whiteSpace: 'nowrap',
      }}
    >
      {children}
    </span>
  );
}
