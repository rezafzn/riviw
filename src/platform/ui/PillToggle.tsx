import { tokens } from '../tokens';

export interface PillToggleOption<T extends string> {
  value: T;
  label: string;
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
        padding: '2px',
        borderRadius: tokens.radius.control,
        backgroundColor: tokens.colors.surface.muted,
        border: `1px solid ${tokens.colors.border.default}`,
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
              height: '26px',
              paddingLeft: tokens.spacing[3],
              paddingRight: tokens.spacing[3],
              borderRadius: tokens.radius.control,
              border: 'none',
              fontFamily: tokens.fontFamily,
              fontSize: tokens.typeScale.xs.fontSize,
              lineHeight: tokens.typeScale.xs.lineHeight,
              fontWeight: tokens.fontWeight.bold,
              backgroundColor: active ? tokens.colors.surface.white : tokens.colors.border.transparent,
              color: active ? tokens.colors.text.primary : tokens.colors.text.secondary,
              boxShadow: active ? tokens.shadow.control : 'none',
              cursor: 'pointer',
              transition: `background-color ${tokens.motion.fast}, color ${tokens.motion.fast}`,
            }}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
