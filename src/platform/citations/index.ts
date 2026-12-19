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

export function formatInTextCitation(citation: SavedCitation, style: CitationStyle, index = 1): string {
  if (style === 'IEEE') {
    return `[${String(index)}]`;
  }
  if (style === 'MLA 9th') {
    return `(${formatAuthorShort(citation.authors, false)})`;
  }
  if (style === 'Chicago') {
    return `(${formatAuthorShort(citation.authors, false)} ${String(citation.year)})`;
  }
  return `(${formatAuthorShort(citation.authors, true)} ${String(citation.year)})`;
}

export function formatReferenceEntry(citation: SavedCitation, style: CitationStyle, index = 1): string {
  const venue = citation.venue || citation.shortVenue;
  if (style === 'IEEE') {
    return `[${String(index)}] ${citation.authors}, "${citation.title}," ${venue}, ${String(citation.year)}.`;
  }
  if (style === 'MLA 9th') {
    return `${citation.authors}. "${citation.title}." ${venue}, ${String(citation.year)}.`;
  }
  if (style === 'Chicago') {
    return `${citation.authors}. ${String(citation.year)}. "${citation.title}." ${venue}.`;
  }
  return `${citation.authors} (${String(citation.year)}). ${citation.title}. ${venue}.`;
}

function bibtexTypeFor(publicationType: PublicationType): string {
  if (publicationType === 'Conference') return 'inproceedings';
  if (publicationType === 'Book') return 'book';
  return 'article';
}

export function buildBibtexEntry(citation: SavedCitation): string {
  if (citation.bibtex.trim()) return citation.bibtex.trim();
  const entryType = bibtexTypeFor(citation.publicationType);
  const key = slugifyKey(citation.id).replace(/-/g, '');
  const venueField = entryType === 'inproceedings' ? 'booktitle' : entryType === 'book' ? 'publisher' : 'journal';
  const venueValue = entryType === 'book' ? citation.publisher || citation.venue : citation.venue;
  return [
    `@${entryType}{${key},`,
    `  title={${citation.title}},`,
    `  author={${citation.authors}},`,
    `  ${venueField}={${venueValue}},`,
    `  year={${String(citation.year)}},`,
    `}`,
  ].join('\n');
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
