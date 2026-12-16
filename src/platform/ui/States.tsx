import type { ReactNode } from 'react';
import { AlertCircle, Inbox, Loader2 } from 'lucide-react';
import { tokens } from '../tokens';

export interface StateCardProps {
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ title, description, action }: StateCardProps) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        textAlign: 'center',
        gap: tokens.spacing[3],
        padding: tokens.spacing[8],
        borderRadius: tokens.radius.card,
        backgroundColor: tokens.colors.surface.subtle,
        border: `1px dashed ${tokens.colors.border.default}`,
      }}
    >
      <Inbox size={24} style={{ color: tokens.colors.text.muted }} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[1] }}>
        <p
          style={{
            margin: 0,
            fontFamily: tokens.fontFamily,
            fontSize: tokens.typeScale.base.fontSize,
            lineHeight: tokens.typeScale.base.lineHeight,
            fontWeight: tokens.fontWeight.bold,
            color: tokens.colors.text.primary,
          }}
        >
          {title}
        </p>
        <p
          style={{
            margin: 0,
            fontFamily: tokens.fontFamily,
            fontSize: tokens.typeScale.sm.fontSize,
            lineHeight: tokens.typeScale.sm.lineHeight,
            color: tokens.colors.text.secondary,
          }}
        >
          {description}
        </p>
      </div>
      {action}
    </div>
  );
}

export function LoadingState({ label = 'Loading...' }: { label?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: tokens.spacing[2],
        padding: tokens.spacing[6],
        borderRadius: tokens.radius.card,
        backgroundColor: tokens.colors.surface.subtle,
        border: `1px solid ${tokens.colors.border.default}`,
        fontFamily: tokens.fontFamily,
        fontSize: tokens.typeScale.sm.fontSize,
        color: tokens.colors.text.secondary,
      }}
    >
      <Loader2 size={16} className="animate-spin" style={{ color: tokens.colors.brand.primary }} />
      <span>{label}</span>
    </div>
  );
}

export function ErrorState({ title, description, action }: StateCardProps) {
  return (
    <div
      role="alert"
      style={{
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        gap: tokens.spacing[4],
        padding: tokens.spacing[4],
        borderRadius: tokens.radius.card,
        backgroundColor: tokens.colors.surface.risk,
        border: `1px solid ${tokens.colors.border.risk}`,
        color: tokens.colors.text.risk,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: tokens.spacing[3] }}>
        <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[1] }}>
          <strong
            style={{
              fontFamily: tokens.fontFamily,
              fontSize: tokens.typeScale.sm.fontSize,
              lineHeight: tokens.typeScale.sm.lineHeight,
            }}
          >
            {title}
          </strong>
          <span
            style={{
              fontFamily: tokens.fontFamily,
              fontSize: tokens.typeScale.xs.fontSize,
              lineHeight: tokens.typeScale.xs.lineHeight,
            }}
          >
            {description}
          </span>
        </div>
      </div>
      {action}
    </div>
  );
}
