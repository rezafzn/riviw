import type { InputHTMLAttributes } from 'react';
import { Search } from 'lucide-react';
import { tokens } from '../tokens';

export interface SearchInputProps extends InputHTMLAttributes<HTMLInputElement> {
  width?: string;
}

export function SearchInput({ width = '224px', style, ...rest }: SearchInputProps) {
  return (
    <div
      style={{
        position: 'relative',
        display: 'inline-flex',
        alignItems: 'center',
        width,
        height: '32px',
      }}
    >
      <Search
        size={16}
        style={{
          position: 'absolute',
          left: tokens.spacing[2],
          color: tokens.colors.text.muted,
          pointerEvents: 'none',
        }}
      />
      <input
        type="search"
        style={{
          width: '100%',
          height: '100%',
          paddingLeft: tokens.spacing[8],
          paddingRight: tokens.spacing[3],
          borderRadius: tokens.radius.control,
          border: `1px solid ${tokens.colors.border.default}`,
          backgroundColor: tokens.colors.surface.white,
          color: tokens.colors.text.primary,
          fontFamily: tokens.fontFamily,
          fontSize: tokens.typeScale.xs.fontSize,
          lineHeight: tokens.typeScale.xs.lineHeight,
          outline: 'none',
          ...style,
        }}
        {...rest}
      />
    </div>
  );
}

export function TextInput({ style, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      style={{
        width: '100%',
        height: '36px',
        paddingLeft: tokens.spacing[3],
        paddingRight: tokens.spacing[3],
        borderRadius: tokens.radius.control,
        border: `1px solid ${tokens.colors.border.default}`,
        backgroundColor: tokens.colors.surface.white,
        color: tokens.colors.text.primary,
        fontFamily: tokens.fontFamily,
        fontSize: tokens.typeScale.sm.fontSize,
        lineHeight: tokens.typeScale.sm.lineHeight,
        outline: 'none',
        ...style,
      }}
      {...rest}
    />
  );
}
