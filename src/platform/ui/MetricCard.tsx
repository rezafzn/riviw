import { tokens } from '../tokens';

export interface MetricCardProps {
  label: string;
  value: number | string;
}

export function MetricCard({ label, value }: MetricCardProps) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: tokens.spacing[2],
        padding: tokens.spacing[4],
        borderRadius: tokens.radius.card,
        backgroundColor: tokens.colors.surface.white,
        border: `1px solid ${tokens.colors.border.default}`,
      }}
    >
      <span
        style={{
          fontFamily: tokens.fontFamily,
          fontSize: tokens.typeScale.xs.fontSize,
          lineHeight: tokens.typeScale.xs.lineHeight,
          fontWeight: tokens.fontWeight.bold,
          color: tokens.colors.text.secondary,
          letterSpacing: '0.04em',
          textTransform: 'uppercase',
        }}
      >
        {label}
      </span>
      <span
        style={{
          fontFamily: tokens.fontFamily,
          fontSize: tokens.typeScale.h1.fontSize,
          lineHeight: tokens.typeScale.h1.lineHeight,
          fontWeight: tokens.fontWeight.bold,
          color: tokens.colors.text.primary,
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        {value}
      </span>
    </div>
  );
}
