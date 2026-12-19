import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { tokens } from '../tokens';

export interface ResizeHandleProps {
  ariaLabel: string;
  value: number;
  min: number;
  max: number;
  defaultValue: number;
  onChange: (next: number) => void;
  invert?: boolean;
  step?: number;
}

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.round(val)));
}

export function ResizeHandle({
  ariaLabel,
  value,
  min,
  max,
  defaultValue,
  onChange,
  invert = false,
  step = 16,
}: ResizeHandleProps) {
  const [isDragging, setIsDragging] = useState(false);
  const startXRef = useRef(0);
  const startValRef = useRef(value);

  useEffect(() => {
    if (!isDragging) return;

    const handlePointerMove = (e: PointerEvent) => {
      const delta = e.clientX - startXRef.current;
      const signedDelta = invert ? -delta : delta;
      onChange(clamp(startValRef.current + signedDelta, min, max));
    };

    const handlePointerUp = () => {
      setIsDragging(false);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };

    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);

    return () => {
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [isDragging, invert, max, min, onChange]);

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    startXRef.current = e.clientX;
    startValRef.current = value;
    setIsDragging(true);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const deltaStep = e.shiftKey ? step * 2 : step;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      onChange(clamp(value + (invert ? deltaStep : -deltaStep), min, max));
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      onChange(clamp(value + (invert ? -deltaStep : deltaStep), min, max));
    } else if (e.key === 'Home') {
      e.preventDefault();
      onChange(min);
    } else if (e.key === 'End') {
      e.preventDefault();
      onChange(max);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      onChange(defaultValue);
    }
  };

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={ariaLabel}
      aria-valuenow={value}
      aria-valuemin={min}
      aria-valuemax={max}
      tabIndex={0}
      title="Drag to resize · Double-click to reset"
      className={isDragging ? 'folio-resize-handle folio-resize-handle--active' : 'folio-resize-handle'}
      onPointerDown={handlePointerDown}
      onDoubleClick={() => {
        onChange(defaultValue);
      }}
      onKeyDown={handleKeyDown}
      style={{
        width: '6px',
        marginLeft: '-3px',
        marginRight: '-3px',
        flexShrink: 0,
        position: 'relative',
        zIndex: 10,
        cursor: 'col-resize',
        backgroundColor: tokens.colors.border.transparent,
        touchAction: 'none',
      }}
    >
      <span aria-hidden="true" className="folio-resize-handle__bar" />
    </div>
  );
}
