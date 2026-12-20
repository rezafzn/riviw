export type DiffSegmentType = 'same' | 'added' | 'removed';

export interface DiffSegment {
  type: DiffSegmentType;
  text: string;
}

function tokenizePreservingWhitespace(input: string): string[] {
  if (!input) {
    return [];
  }
  return input.split(/(\s+)/).filter((part) => part.length > 0);
}

function pushMergedSegment(segments: DiffSegment[], type: DiffSegmentType, text: string): void {
  if (!text) {
    return;
  }
  const previous = segments[segments.length - 1];
  if (previous && previous.type === type) {
    previous.text += text;
    return;
  }
  segments.push({ type, text });
}

export function computeWordDiff(beforeText: string, afterText: string): DiffSegment[] {
  if (beforeText === afterText) {
    return beforeText ? [{ type: 'same', text: beforeText }] : [];
  }

  const beforeTokens = tokenizePreservingWhitespace(beforeText);
  const afterTokens = tokenizePreservingWhitespace(afterText);

  if (beforeTokens.length === 0) {
    return [{ type: 'added', text: afterText }];
  }
  if (afterTokens.length === 0) {
    return [{ type: 'removed', text: beforeText }];
  }

  const rows = beforeTokens.length;
  const cols = afterTokens.length;
  const lcs: number[][] = Array.from({ length: rows + 1 }, () =>
    Array.from({ length: cols + 1 }, () => 0),
  );

  for (let i = rows - 1; i >= 0; i -= 1) {
    const row = lcs[i];
    const nextRow = lcs[i + 1];
    if (!row || !nextRow) {
      continue;
    }
    const beforeToken = beforeTokens[i];
    for (let j = cols - 1; j >= 0; j -= 1) {
      if (beforeToken === afterTokens[j]) {
        row[j] = (nextRow[j + 1] ?? 0) + 1;
      } else {
        row[j] = Math.max(nextRow[j] ?? 0, row[j + 1] ?? 0);
      }
    }
  }

  const segments: DiffSegment[] = [];
  let i = 0;
  let j = 0;

  while (i < rows && j < cols) {
    const beforeToken = beforeTokens[i] ?? '';
    const afterToken = afterTokens[j] ?? '';
    if (beforeToken === afterToken) {
      pushMergedSegment(segments, 'same', beforeToken);
      i += 1;
      j += 1;
    } else {
      const down = lcs[i + 1]?.[j] ?? 0;
      const right = lcs[i]?.[j + 1] ?? 0;
      if (down >= right) {
        pushMergedSegment(segments, 'removed', beforeToken);
        i += 1;
      } else {
        pushMergedSegment(segments, 'added', afterToken);
        j += 1;
      }
    }
  }

  while (i < rows) {
    pushMergedSegment(segments, 'removed', beforeTokens[i] ?? '');
    i += 1;
  }

  while (j < cols) {
    pushMergedSegment(segments, 'added', afterTokens[j] ?? '');
    j += 1;
  }

  return segments;
}
