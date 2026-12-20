import type { CitationStyle, IndexTier, PublicationType, SavedCitation } from '../store/context';

function slugifyKey(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'citation';
}

function extractFirstAuthorSurname(authors: string): string {
  const first = authors.split(/\s+and\s+|;/i)[0]?.trim() || 'Unknown';
  if (first.includes(',')) {
    return first.split(',')[0]?.trim() || 'Unknown';
  }
  const parts = first.split(/\s+/).filter(Boolean);
  return parts[parts.length - 1] || 'Unknown';
}

function countAuthors(authors: string): number {
  const trimmed = authors.trim();
  if (!trimmed) return 0;
  if (/et al\.?/i.test(trimmed) || /\band\s+others\b/i.test(trimmed)) return 3;
  if (/\band\b/i.test(trimmed)) {
    return trimmed.split(/\s+and\s+/i).filter((p) => p.trim()).length;
  }
  if (trimmed.includes(';')) {
    return trimmed.split(';').filter((p) => p.trim()).length;
  }
  const commaParts = trimmed.split(',').filter((p) => p.trim());
  if (commaParts.length >= 4) return Math.ceil(commaParts.length / 2);
  return 1;
}

function extractSecondAuthorSurname(authors: string): string | null {
  const andParts = authors.split(/\s+and\s+/i).map((p) => p.trim()).filter(Boolean);
  if (andParts.length >= 2) {
    return extractFirstAuthorSurname(andParts[1] ?? '');
  }
  const semiParts = authors.split(';').map((p) => p.trim()).filter(Boolean);
  if (semiParts.length >= 2) {
    return extractFirstAuthorSurname(semiParts[1] ?? '');
  }
  return null;
}

function formatAuthorShort(authors: string, useCommaBeforeYear: boolean): string {
  const first = extractFirstAuthorSurname(authors);
  const count = countAuthors(authors);
  if (count >= 3) {
    return `${first} et al.${useCommaBeforeYear ? ',' : ''}`;
  }
  if (count === 2) {
    const second = extractSecondAuthorSurname(authors);
    if (second) {
      return `${first} & ${second}${useCommaBeforeYear ? ',' : ''}`;
    }
  }
  return `${first}${useCommaBeforeYear ? ',' : ''}`;
}

export interface CitationFormatOptions {
  includePageNumber?: boolean;
  page?: string;
  locator?: string;
  suppressAuthor?: boolean;
  prefix?: string;
  suffix?: string;
}

export type OverlapRiskLevel = 'low' | 'medium' | 'high';

export interface TextSpan {
  start: number;
  end: number;
  text: string;
}

export interface TextOverlapResult {
  percentage: number;
  riskLevel: OverlapRiskLevel;
  matchedNgrams: string[];
  claimSpans: TextSpan[];
  quoteSpans: TextSpan[];
}

interface IndexedToken {
  norm: string;
  start: number;
  end: number;
}

const OVERLAP_STOPWORDS = new Set([
  'a',
  'an',
  'and',
  'are',
  'as',
  'at',
  'be',
  'by',
  'for',
  'from',
  'has',
  'in',
  'is',
  'it',
  'of',
  'on',
  'or',
  'that',
  'the',
  'to',
  'was',
  'were',
  'with',
]);

function resolveEffectiveLocator(options?: CitationFormatOptions): string {
  const rawPage = options?.includePageNumber ? (options.page?.trim() ?? '') : '';
  const rawLocator = options?.locator?.trim() ?? '';
  return rawLocator || rawPage;
}

function formatInTextLocator(rawLocator: string, style: CitationStyle): string {
  const trimmed = rawLocator.trim();
  if (!trimmed) return '';
  if (/^\d+(?:\s*[-–]\s*\d+)?$/.test(trimmed)) {
    if (style === 'APA 7th Edition' || style === 'IEEE') {
      return /[-–]/.test(trimmed) ? `pp. ${trimmed}` : `p. ${trimmed}`;
    }
    return trimmed;
  }
  return trimmed;
}

function formatReferenceLocator(rawLocator: string): string {
  const trimmed = rawLocator.trim();
  if (!trimmed) return '';
  if (/^\d+(?:\s*[-–]\s*\d+)?$/.test(trimmed)) {
    return /[-–]/.test(trimmed) ? `pp. ${trimmed}` : `p. ${trimmed}`;
  }
  return trimmed;
}

function wrapParens(core: string, cleanPrefix: string, cleanSuffix: string): string {
  const withPrefix = cleanPrefix ? `${cleanPrefix} ${core}` : core;
  const withSuffix = cleanSuffix
    ? `${withPrefix}${/^[,;.]/.test(cleanSuffix) ? '' : ', '}${cleanSuffix}`
    : withPrefix;
  return `(${withSuffix})`;
}

export function formatInTextCitation(
  citation: SavedCitation,
  style: CitationStyle,
  index = 1,
  options?: CitationFormatOptions,
): string {
  const effectiveLocator = resolveEffectiveLocator(options);
  const cleanPrefix = options?.prefix?.trim() ?? '';
  const cleanSuffix = options?.suffix?.trim() ?? '';
  const suppressAuthor = options?.suppressAuthor === true;
  const formattedLocator = formatInTextLocator(effectiveLocator, style);

  if (style === 'IEEE') {
    const prefixPart = cleanPrefix ? `${cleanPrefix} ` : '';
    const locatorPart = formattedLocator ? `, ${formattedLocator}` : '';
    const suffixPart = cleanSuffix
      ? `${/^[,;.]/.test(cleanSuffix) ? '' : ', '}${cleanSuffix}`
      : '';
    return `[${prefixPart}${String(index)}${locatorPart}${suffixPart}]`;
  }

  if (style === 'MLA 9th') {
    const core = suppressAuthor
      ? formattedLocator || String(citation.year)
      : `${formatAuthorShort(citation.authors, false)}${formattedLocator ? ` ${formattedLocator}` : ''}`;
    return wrapParens(core, cleanPrefix, cleanSuffix);
  }

  if (style === 'Chicago') {
    const core = suppressAuthor
      ? `${String(citation.year)}${formattedLocator ? `, ${formattedLocator}` : ''}`
      : `${formatAuthorShort(citation.authors, false)} ${String(citation.year)}${formattedLocator ? `, ${formattedLocator}` : ''}`;
    return wrapParens(core, cleanPrefix, cleanSuffix);
  }

  const core = suppressAuthor
    ? `${String(citation.year)}${formattedLocator ? `, ${formattedLocator}` : ''}`
    : `${formatAuthorShort(citation.authors, true)} ${String(citation.year)}${formattedLocator ? `, ${formattedLocator}` : ''}`;
  return wrapParens(core, cleanPrefix, cleanSuffix);
}

export function formatReferenceEntry(
  citation: SavedCitation,
  style: CitationStyle,
  index = 1,
  options?: CitationFormatOptions,
): string {
  const venue = citation.venue || citation.shortVenue;
  const suppressAuthor = options?.suppressAuthor === true;
  const effectiveLocator = resolveEffectiveLocator(options);
  const formattedLocator = formatReferenceLocator(effectiveLocator);
  const cleanPrefix = options?.prefix?.trim() ?? '';
  const cleanSuffix = options?.suffix?.trim() ?? '';

  let base: string;
  if (style === 'IEEE') {
    base = suppressAuthor
      ? `[${String(index)}] "${citation.title}," ${venue}, ${String(citation.year)}.`
      : `[${String(index)}] ${citation.authors}, "${citation.title}," ${venue}, ${String(citation.year)}.`;
  } else if (style === 'MLA 9th') {
    base = suppressAuthor
      ? `"${citation.title}." ${venue}, ${String(citation.year)}.`
      : `${citation.authors}. "${citation.title}." ${venue}, ${String(citation.year)}.`;
  } else if (style === 'Chicago') {
    base = suppressAuthor
      ? `"${citation.title}." ${String(citation.year)}. ${venue}.`
      : `${citation.authors}. ${String(citation.year)}. "${citation.title}." ${venue}.`;
  } else {
    base = suppressAuthor
      ? `${citation.title} (${String(citation.year)}). ${venue}.`
      : `${citation.authors} (${String(citation.year)}). ${citation.title}. ${venue}.`;
  }

  const withLocator = formattedLocator ? `${base.slice(0, -1)}, ${formattedLocator}.` : base;
  const withPrefix = cleanPrefix ? `${cleanPrefix} ${withLocator}` : withLocator;
  return cleanSuffix ? `${withPrefix} ${cleanSuffix}` : withPrefix;
}

function tokenizeWithSpans(text: string): IndexedToken[] {
  const tokens: IndexedToken[] = [];
  const pattern = /[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g;
  for (const match of text.matchAll(pattern)) {
    const raw = match[0];
    const index = match.index;
    tokens.push({
      norm: raw.toLowerCase(),
      start: index,
      end: index + raw.length,
    });
  }
  return tokens;
}

function buildSpans(original: string, tokens: IndexedToken[], covered: boolean[]): TextSpan[] {
  const spans: TextSpan[] = [];
  let idx = 0;
  while (idx < tokens.length) {
    if (!covered[idx]) {
      idx += 1;
      continue;
    }
    const startIdx = idx;
    while (idx + 1 < tokens.length && covered[idx + 1]) {
      idx += 1;
    }
    const startTok = tokens[startIdx];
    const endTok = tokens[idx];
    if (startTok && endTok) {
      const prev = spans[spans.length - 1];
      if (prev && startTok.start <= prev.end) {
        const mergedEnd = Math.max(prev.end, endTok.end);
        prev.end = mergedEnd;
        prev.text = original.slice(prev.start, mergedEnd);
      } else {
        spans.push({
          start: startTok.start,
          end: endTok.end,
          text: original.slice(startTok.start, endTok.end),
        });
      }
    }
    idx += 1;
  }
  return spans;
}

function countCovered(covered: boolean[]): number {
  let count = 0;
  for (const flag of covered) {
    if (flag) count += 1;
  }
  return count;
}

function resolveRiskLevel(percentage: number): OverlapRiskLevel {
  if (percentage >= 50) return 'high';
  if (percentage >= 25) return 'medium';
  return 'low';
}

export function computeTextOverlap(claimText: string, sourceQuote: string): TextOverlapResult {
  const claimTokens = tokenizeWithSpans(claimText);
  const quoteTokens = tokenizeWithSpans(sourceQuote);

  if (claimTokens.length === 0 || quoteTokens.length === 0) {
    return {
      percentage: 0,
      riskLevel: 'low',
      matchedNgrams: [],
      claimSpans: [],
      quoteSpans: [],
    };
  }

  if (claimTokens.length === 1 && quoteTokens.length === 1) {
    const cTok = claimTokens[0];
    const qTok = quoteTokens[0];
    if (cTok && qTok && cTok.norm === qTok.norm && !OVERLAP_STOPWORDS.has(cTok.norm)) {
      return {
        percentage: 100,
        riskLevel: 'high',
        matchedNgrams: [],
        claimSpans: [
          {
            start: cTok.start,
            end: cTok.end,
            text: claimText.slice(cTok.start, cTok.end),
          },
        ],
        quoteSpans: [
          {
            start: qTok.start,
            end: qTok.end,
            text: sourceQuote.slice(qTok.start, qTok.end),
          },
        ],
      };
    }
  }

  const claimCovered = new Array<boolean>(claimTokens.length).fill(false);
  const quoteCovered = new Array<boolean>(quoteTokens.length).fill(false);
  const matchedNgramSet = new Set<string>();

  for (let i = 0; i < claimTokens.length; i += 1) {
    for (let j = 0; j < quoteTokens.length; j += 1) {
      const cStart = claimTokens[i];
      const qStart = quoteTokens[j];
      if (!cStart || !qStart || cStart.norm !== qStart.norm) continue;
      if (i > 0 && j > 0 && claimTokens[i - 1]?.norm === quoteTokens[j - 1]?.norm) {
        continue;
      }

      let runLen = 1;
      while (
        i + runLen < claimTokens.length &&
        j + runLen < quoteTokens.length &&
        claimTokens[i + runLen]?.norm === quoteTokens[j + runLen]?.norm
      ) {
        runLen += 1;
      }

      if (runLen >= 2) {
        const parts: string[] = [];
        for (let k = 0; k < runLen; k += 1) {
          claimCovered[i + k] = true;
          quoteCovered[j + k] = true;
          const tok = claimTokens[i + k];
          if (tok) parts.push(tok.norm);
        }
        matchedNgramSet.add(parts.join(' '));
      }
    }
  }

  const quoteUncoveredFreq = new Map<string, number>();
  for (let j = 0; j < quoteTokens.length; j += 1) {
    if (quoteCovered[j]) continue;
    const tok = quoteTokens[j];
    if (!tok || OVERLAP_STOPWORDS.has(tok.norm)) continue;
    quoteUncoveredFreq.set(tok.norm, (quoteUncoveredFreq.get(tok.norm) ?? 0) + 1);
  }

  let uncoveredUnigramMatches = 0;
  for (let i = 0; i < claimTokens.length; i += 1) {
    if (claimCovered[i]) continue;
    const tok = claimTokens[i];
    if (!tok || OVERLAP_STOPWORDS.has(tok.norm)) continue;
    const available = quoteUncoveredFreq.get(tok.norm) ?? 0;
    if (available > 0) {
      uncoveredUnigramMatches += 1;
      quoteUncoveredFreq.set(tok.norm, available - 1);
    }
  }

  const ngramPairs = Math.min(countCovered(claimCovered), countCovered(quoteCovered));
  const effectiveMatched = ngramPairs + 0.5 * uncoveredUnigramMatches;
  const percentage = Math.min(
    100,
    Math.round((2 * effectiveMatched * 100) / (claimTokens.length + quoteTokens.length)),
  );

  return {
    percentage,
    riskLevel: resolveRiskLevel(percentage),
    matchedNgrams: [...matchedNgramSet],
    claimSpans: buildSpans(claimText, claimTokens, claimCovered),
    quoteSpans: buildSpans(sourceQuote, quoteTokens, quoteCovered),
  };
}

function bibtexTypeFor(publicationType: PublicationType): string {
  if (publicationType === 'Conference') return 'inproceedings';
  if (publicationType === 'Book') return 'book';
  return 'article';
}

export function getCitationBibtexKey(citation: SavedCitation): string {
  const extracted = /@\w+\s*\{\s*([^,\s}]+)/.exec(citation.bibtex)?.[1]?.trim();
  if (extracted) return extracted;
  return slugifyKey(citation.id).replace(/-/g, '');
}

export function buildBibtexEntry(citation: SavedCitation, keyOverride?: string): string {
  const cleanOverride = keyOverride?.trim();
  if (citation.bibtex.trim()) {
    if (cleanOverride) {
      return citation.bibtex.trim().replace(/^(@\w+\s*\{\s*)([^,\s}]+)/, `$1${cleanOverride}`);
    }
    return citation.bibtex.trim();
  }
  const entryType = bibtexTypeFor(citation.publicationType);
  const key = cleanOverride || slugifyKey(citation.id).replace(/-/g, '');
  const venueField = entryType === 'inproceedings' ? 'booktitle' : entryType === 'book' ? 'publisher' : 'journal';
  const venueValue = entryType === 'book' ? citation.publisher || citation.venue : citation.venue;
  const lines = [
    `@${entryType}{${key},`,
    `  title={${citation.title}},`,
    `  author={${citation.authors}},`,
    `  ${venueField}={${venueValue}},`,
    `  year={${String(citation.year)}},`,
  ];
  if (/\b10\.\d{4,9}\//i.test(citation.issnOrIsbn)) {
    lines.push(`  doi={${citation.issnOrIsbn.trim()}},`);
  }
  lines.push('}');
  return lines.join('\n');
}

export function exportCitationsToBibtex(citations: SavedCitation[]): string {
  return citations.map((citation) => buildBibtexEntry(citation)).join('\n\n');
}

function inferPublicationType(rawType: string): { publicationType: PublicationType; indexTier: IndexTier } {
  const normalized = rawType.toLowerCase();
  if (
    normalized.includes('inproceedings') ||
    normalized.includes('conference') ||
    normalized.includes('proceedings') ||
    normalized === 'conf' ||
    normalized === 'cpaper'
  ) {
    return { publicationType: 'Conference', indexTier: 'Conference' };
  }
  if (normalized.includes('book') || normalized === 'incollection') {
    return { publicationType: 'Book', indexTier: 'Book' };
  }
  return { publicationType: 'Journal', indexTier: 'Q1' };
}

function parseBibtexFields(body: string): Record<string, string> {
  const fields: Record<string, string> = {};
  let i = 0;
  const len = body.length;
  while (i < len) {
    while (i < len && /[\s,]/.test(body[i] ?? '')) i += 1;
    if (i >= len) break;
    let key = '';
    while (i < len && /[a-zA-Z0-9_-]/.test(body[i] ?? '')) {
      key += body[i] ?? '';
      i += 1;
    }
    while (i < len && /\s/.test(body[i] ?? '')) i += 1;
    if (body[i] !== '=' || !key) {
      while (i < len && body[i] !== ',') i += 1;
      continue;
    }
    i += 1;
    while (i < len && /\s/.test(body[i] ?? '')) i += 1;
    let value = '';
    const opener = body[i];
    if (opener === '{') {
      i += 1;
      let depth = 1;
      while (i < len && depth > 0) {
        const ch = body[i] ?? '';
        if (ch === '{') depth += 1;
        else if (ch === '}') depth -= 1;
        if (depth > 0) value += ch;
        i += 1;
      }
    } else if (opener === '"') {
      i += 1;
      while (i < len) {
        const ch = body[i] ?? '';
        if (ch === '"' && body[i - 1] !== '\\') {
          i += 1;
          break;
        }
        value += ch;
        i += 1;
      }
    } else {
      while (i < len && body[i] !== ',') {
        value += body[i] ?? '';
        i += 1;
      }
    }
    fields[key.toLowerCase()] = value.replace(/\s+/g, ' ').trim();
  }
  return fields;
}

export function parseBibtex(raw: string, listName = 'Imported'): SavedCitation[] {
  const results: SavedCitation[] = [];
  let i = 0;
  const len = raw.length;
  while (i < len) {
    const atIndex = raw.indexOf('@', i);
    if (atIndex === -1) break;
    let cursor = atIndex + 1;
    let entryType = '';
    while (cursor < len && /[a-zA-Z]/.test(raw[cursor] ?? '')) {
      entryType += raw[cursor] ?? '';
      cursor += 1;
    }
    while (cursor < len && /\s/.test(raw[cursor] ?? '')) cursor += 1;
    if (raw[cursor] !== '{' || !entryType) {
      i = cursor + 1;
      continue;
    }
    const blockStart = cursor + 1;
    let depth = 1;
    cursor += 1;
    while (cursor < len && depth > 0) {
      if (raw[cursor] === '{') depth += 1;
      else if (raw[cursor] === '}') depth -= 1;
      cursor += 1;
    }
    const inner = raw.slice(blockStart, cursor - 1);
    const fullEntry = raw.slice(atIndex, cursor).trim();
    i = cursor;

    const lowerType = entryType.toLowerCase();
    if (lowerType === 'comment' || lowerType === 'preamble' || lowerType === 'string') {
      continue;
    }

    const commaIndex = inner.indexOf(',');
    if (commaIndex === -1) continue;
    const rawKey = inner.slice(0, commaIndex).trim();
    const fields = parseBibtexFields(inner.slice(commaIndex + 1));
    const title = fields.title?.replace(/[{}]/g, '').trim() || '';
    if (!title) continue;

    const authors = fields.author || fields.editor || 'Unknown authors';
    const parsedYear = Number.parseInt(fields.year ?? '', 10);
    const year = Number.isFinite(parsedYear) ? parsedYear : new Date().getFullYear();
    const venue = fields.journal || fields.booktitle || fields.publisher || 'Imported Reference';
    const { publicationType, indexTier } = inferPublicationType(lowerType);
    const id = slugifyKey(rawKey || `${extractFirstAuthorSurname(authors)}-${String(year)}`);
    const abstractText = fields.abstract?.trim() || '';

    results.push({
      id,
      title,
      authors,
      year,
      venue,
      shortVenue: venue.slice(0, 24),
      publisher: (fields.publisher || venue).toUpperCase().slice(0, 24),
      publicationType,
      indexTier,
      listName,
      issnOrIsbn: fields.doi || fields.issn || fields.isbn || 'N/A',
      mendeleyFolder: listName,
      citedCount: 0,
      lastSynced: 'Imported',
      citedSnippets: abstractText
        ? [{ id: `${id}-abs`, sectionLabel: 'Imported Abstract', quote: abstractText }]
        : [],
      bibtex: fullEntry,
    });
  }
  return results;
}

export function parseRis(raw: string, listName = 'Imported'): SavedCitation[] {
  const lines = raw.split(/\r?\n/);
  const results: SavedCitation[] = [];
  let record: {
    type: string;
    titles: string[];
    authors: string[];
    year: string;
    venues: string[];
    publisher: string;
    ids: string[];
    abstracts: string[];
  } | null = null;

  const flush = () => {
    if (!record) return;
    const title = record.titles[0]?.trim() || '';
    if (!title) {
      record = null;
      return;
    }
    const authors = record.authors.length > 0 ? record.authors.join(' and ') : 'Unknown authors';
    const yearMatch = record.year.match(/\d{4}/);
    const year = yearMatch ? Number.parseInt(yearMatch[0], 10) : new Date().getFullYear();
    const venue = record.venues[0]?.trim() || record.publisher.trim() || 'Imported Reference';
    const { publicationType, indexTier } = inferPublicationType(record.type);
    const id = slugifyKey(`${extractFirstAuthorSurname(authors)}-${String(year)}-${title.slice(0, 16)}`);
    const abstractText = record.abstracts.join(' ').trim();
    const citation: SavedCitation = {
      id,
      title,
      authors,
      year,
      venue,
      shortVenue: venue.slice(0, 24),
      publisher: (record.publisher || venue).toUpperCase().slice(0, 24),
      publicationType,
      indexTier,
      listName,
      issnOrIsbn: record.ids[0]?.trim() || 'N/A',
      mendeleyFolder: listName,
      citedCount: 0,
      lastSynced: 'Imported',
      citedSnippets: abstractText
        ? [{ id: `${id}-abs`, sectionLabel: 'Imported Abstract', quote: abstractText }]
        : [],
      bibtex: '',
    };
    citation.bibtex = buildBibtexEntry(citation);
    results.push(citation);
    record = null;
  };

  for (const line of lines) {
    const match = line.match(/^([A-Z0-9]{2})\s{2}-\s?(.*)$/);
    if (!match) continue;
    const tag = match[1] ?? '';
    const value = (match[2] ?? '').trim();
    if (tag === 'TY') {
      flush();
      record = {
        type: value,
        titles: [],
        authors: [],
        year: '',
        venues: [],
        publisher: '',
        ids: [],
        abstracts: [],
      };
      continue;
    }
    if (!record) continue;
    if (tag === 'ER') {
      flush();
    } else if (tag === 'TI' || tag === 'T1') {
      record.titles.push(value);
    } else if (tag === 'AU' || tag === 'A1') {
      record.authors.push(value);
    } else if (tag === 'PY' || tag === 'Y1') {
      if (!record.year) record.year = value;
    } else if (tag === 'JO' || tag === 'T2' || tag === 'JF') {
      record.venues.push(value);
    } else if (tag === 'PB') {
      record.publisher = value;
    } else if (tag === 'DO' || tag === 'SN') {
      record.ids.push(value);
    } else if (tag === 'AB' || tag === 'N2') {
      record.abstracts.push(value);
    }
  }
  flush();
  return results;
}

export function parseCitationFile(filename: string, content: string, listName = 'Imported'): SavedCitation[] {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.ris') || /^TY\s{2}-/m.test(content)) {
    return parseRis(content, listName);
  }
  return parseBibtex(content, listName);
}
