import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { tokens } from '../tokens';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'mint';
export type ButtonSize = 'sm' | 'md';
export type ButtonShape = 'card' | 'control' | 'pill';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  shape?: ButtonShape;
  icon?: ReactNode;
  iconPosition?: 'left' | 'right';
  children: ReactNode;
}

const variantStyles: Record<ButtonVariant, { background: string; color: string; border: string }> = {
  primary: {
    background: tokens.colors.brand.primary,
    color: tokens.colors.text.inverse,
    border: `1px solid ${tokens.colors.brand.primary}`,
  },
  secondary: {
    background: tokens.colors.surface.white,
    color: tokens.colors.text.primary,
    border: `1px solid ${tokens.colors.border.default}`,
  },
  ghost: {
    background: tokens.colors.border.transparent,
    color: tokens.colors.text.secondary,
    border: `1px solid ${tokens.colors.border.transparent}`,
  },
  mint: {
    background: tokens.colors.surface.mint75,
    color: tokens.colors.brand.inkOnMint,
    border: `1px solid ${tokens.colors.border.transparent}`,
  },
};

export function Button({
  variant = 'secondary',
  size = 'md',
  shape = 'card',
  icon,
  iconPosition = 'left',
  children,
  style,
  type = 'button',
  ...rest
}: ButtonProps) {
  const v = variantStyles[variant];
  const height = size === 'sm' ? '32px' : '36px';
  const paddingX = size === 'sm' ? tokens.spacing[3] : tokens.spacing[4];
  const borderRadius =
    shape === 'pill'
      ? tokens.radius.pill
      : shape === 'control'
        ? tokens.radius.control
        : tokens.radius.card;

  return (
    <button
      type={type}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: tokens.spacing[1],
        height,
        paddingLeft: paddingX,
        paddingRight: paddingX,
        borderRadius,
        fontFamily: tokens.fontFamily,
        fontSize: tokens.typeScale.sm.fontSize,
        lineHeight: tokens.typeScale.sm.lineHeight,
        fontWeight: tokens.fontWeight.regular,
        backgroundColor: v.background,
        color: v.color,
        border: v.border,
        cursor: rest.disabled ? 'not-allowed' : 'pointer',
        opacity: rest.disabled ? 0.6 : 1,
        transition: `background-color ${tokens.motion.fast}, border-color ${tokens.motion.fast}, opacity ${tokens.motion.fast}`,
        whiteSpace: 'nowrap',
        ...style,
      }}
      {...rest}
    >
      {iconPosition === 'left' && icon}
      <span>{children}</span>
      {iconPosition === 'right' && icon}
    </button>
  );
}
