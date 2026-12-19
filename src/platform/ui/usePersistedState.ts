import { useCallback, useState } from 'react';

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.round(val)));
}

export function usePersistedNumber(
  key: string,
  defaultValue: number,
  min: number,
  max: number,
): [number, (next: number) => void] {
  const [value, setValue] = useState<number>(() => {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw !== null) {
        const parsed = Number(raw);
        if (Number.isFinite(parsed)) {
          return clamp(parsed, min, max);
        }
      }
    } catch {
      return defaultValue;
    }
    return defaultValue;
  });

  const update = useCallback(
    (next: number) => {
      const clamped = clamp(next, min, max);
      setValue(clamped);
      try {
        window.localStorage.setItem(key, String(clamped));
      } catch {
        return;
      }
    },
    [key, min, max],
  );

  return [value, update];
}

export function usePersistedBoolean(
  key: string,
  defaultValue: boolean,
): [boolean, (next: boolean | ((prev: boolean) => boolean)) => void] {
  const [value, setValue] = useState<boolean>(() => {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw === 'true') return true;
      if (raw === 'false') return false;
    } catch {
      return defaultValue;
    }
    return defaultValue;
  });

  const update = useCallback(
    (next: boolean | ((prev: boolean) => boolean)) => {
      setValue((prev) => {
        const resolved = typeof next === 'function' ? next(prev) : next;
        try {
          window.localStorage.setItem(key, String(resolved));
        } catch {
          return resolved;
        }
        return resolved;
      });
    },
    [key],
  );

  return [value, update];
}
