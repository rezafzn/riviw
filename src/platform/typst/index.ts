export interface TypstSection {
  level: number;
  heading: string;
  body: string;
  startLine: number;
  endLine: number;
}

export interface ParsedTypstDocument {
  preamble: string;
  sections: TypstSection[];
}

const HEADING_PATTERN = /^(=+)\s+(.+?)\s*$/;
const CITATION_KEY_PATTERN = /@([A-Za-z0-9][A-Za-z0-9_.:-]*)/g;

function normalizeHeading(value: string): string {
  return value.trim().toLowerCase();
}

export function parseTypstSections(source: string): ParsedTypstDocument {
  const lines = source.split('\n');
  const preambleLines: string[] = [];
  const sections: TypstSection[] = [];
  let current: { level: number; heading: string; startLine: number; bodyLines: string[] } | null = null;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i] ?? '';
    const match = HEADING_PATTERN.exec(line);
    if (match) {
      if (current) {
        sections.push({
          level: current.level,
          heading: current.heading,
          body: current.bodyLines.join('\n').replace(/^\n+|\n+$/g, ''),
          startLine: current.startLine,
          endLine: i - 1,
        });
      }
      current = {
        level: (match[1] ?? '=').length,
        heading: (match[2] ?? '').trim(),
        startLine: i,
        bodyLines: [],
      };
      continue;
    }

    if (current) {
      current.bodyLines.push(line);
    } else {
      preambleLines.push(line);
    }
  }

  if (current) {
    sections.push({
      level: current.level,
      heading: current.heading,
      body: current.bodyLines.join('\n').replace(/^\n+|\n+$/g, ''),
      startLine: current.startLine,
      endLine: lines.length - 1,
    });
  }

  return {
    preamble: preambleLines.join('\n').trim(),
    sections,
  };
}

export function getTypstSectionBody(source: string, heading: string): string | null {
  const target = normalizeHeading(heading);
  const { sections } = parseTypstSections(source);
  const found = sections.find((section) => normalizeHeading(section.heading) === target);
  return found ? found.body : null;
}

export function upsertTypstSection(source: string, heading: string, body: string, level = 2): string {
  const safeHeading = heading.trim();
  const safeBody = body.replace(/^\n+|\n+$/g, '');
  const marker = '='.repeat(Math.max(1, Math.min(6, level)));
  const target = normalizeHeading(safeHeading);
  const { preamble, sections } = parseTypstSections(source);
  const existingIndex = sections.findIndex((section) => normalizeHeading(section.heading) === target);

  const nextSections =
    existingIndex >= 0
      ? sections.map((section, index) =>
          index === existingIndex ? { ...section, body: safeBody } : section,
        )
      : [
          ...sections,
          {
            level: Math.max(1, Math.min(6, level)),
            heading: safeHeading,
            body: safeBody,
            startLine: 0,
            endLine: 0,
          },
        ];

  const blocks: string[] = [];
  if (preamble) {
    blocks.push(preamble);
  }
  for (const section of nextSections) {
    const headingLine = `${existingIndex >= 0 && normalizeHeading(section.heading) === target ? '='.repeat(section.level) : section.heading === safeHeading ? marker : '='.repeat(section.level)} ${section.heading}`;
    blocks.push(section.body ? `${headingLine}\n${section.body}` : headingLine);
  }
  return blocks.join('\n\n');
}

export function removeTypstSection(source: string, heading: string): string {
  const target = normalizeHeading(heading);
  const { preamble, sections } = parseTypstSections(source);
  const remaining = sections.filter((section) => normalizeHeading(section.heading) !== target);
  if (remaining.length === sections.length) {
    return source;
  }
  const blocks: string[] = [];
  if (preamble) {
    blocks.push(preamble);
  }
  for (const section of remaining) {
    const headingLine = `${'='.repeat(section.level)} ${section.heading}`;
    blocks.push(section.body ? `${headingLine}\n${section.body}` : headingLine);
  }
  return blocks.join('\n\n');
}

export function countManuscriptWords(source: string): number {
  const cleaned = source
    .replace(/^#.*$/gm, ' ')
    .replace(/^=+\s+/gm, ' ')
    .replace(/[*_`~]/g, ' ')
    .trim();
  if (!cleaned) {
    return 0;
  }
  return cleaned.split(/\s+/).filter(Boolean).length;
}

export function extractTypstCitations(source: string): string[] {
  const keys = new Set<string>();
  const matches = source.matchAll(CITATION_KEY_PATTERN);
  for (const match of matches) {
    const key = match[1]?.replace(/[.:]+$/, '');
    if (key) {
      keys.add(key);
    }
  }
  return [...keys];
}

export interface TypstPreamblePatch {
  page?: string;
  text?: string;
}

function upsertDirective(source: string, pattern: RegExp, directive: string): string {
  if (pattern.test(source)) {
    return source.replace(pattern, directive);
  }
  return source.trim() ? `${directive}\n${source}` : directive;
}

export function syncTypstPreamble(source: string, patch: TypstPreamblePatch): string {
  let next = source;
  if (patch.text !== undefined) {
    next = upsertDirective(next, /^#set\s+text\([^)]*\)/m, patch.text);
  }
  if (patch.page !== undefined) {
    next = upsertDirective(next, /^#set\s+page\([^)]*\)/m, patch.page);
  }
  return next;
}
