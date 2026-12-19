import type { CSSProperties, ReactNode } from 'react';
import { tokens } from '../tokens';

export type BadgeVariant = 'neutral' | 'mint' | 'risk' | 'brand';

export interface BadgeProps {
  variant?: BadgeVariant;
  children: ReactNode;
  style?: CSSProperties;
}

const badgeStyles: Record<BadgeVariant, { background: string; color: string }> = {
  neutral: {
    background: tokens.colors.surface.muted,
    color: tokens.colors.text.primary,
  },
  mint: {
    background: tokens.colors.surface.mint,
    color: tokens.colors.brand.inkOnMint,
  },
  risk: {
    background: tokens.colors.surface.risk,
    color: tokens.colors.text.risk,
  },
  brand: {
    background: tokens.colors.brand.primary,
    color: tokens.colors.text.inverse,
  },
};

export function Badge({ variant = 'neutral', children, style }: BadgeProps) {
  const s = badgeStyles[variant];
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: tokens.spacing[1],
        padding: `${tokens.spacing[1]} ${tokens.spacing[2]}`,
        borderRadius: tokens.radius.control,
        fontFamily: tokens.fontFamily,
        fontSize: tokens.typeScale.xs.fontSize,
        lineHeight: tokens.typeScale.xs.lineHeight,
        fontWeight: tokens.fontWeight.regular,
        backgroundColor: s.background,
        color: s.color,
        whiteSpace: 'nowrap',
        ...style,
      }}
    >
      {children}
    </span>
  );
}
