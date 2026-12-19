import type { CitationStyle, SavedCitation } from '../../platform';

export type EditorMode = 'document' | 'typst';
export type TypstLayoutMode = 'split' | 'code' | 'preview';
export type RibbonTab = 'Home' | 'Insert' | 'Format' | 'Citations' | 'Review';
export type RightSidebarTab = 'citations' | 'assistant';
export type CiteSubTab = 'selected' | 'library';
export type CitationStyleKey = 'apa7' | 'mla9' | 'chicago17' | 'ieee';

export interface PaperInspectorEntry {
  id: string;
  title: string;
  meta: string;
  shortMeta: string;
  doi: string;
  location: string;
  excerptPrefix: string;
  excerptHighlight: string;
  excerptSuffix: string;
  match: string;
  risk: boolean;
  paraphraseConcise: string;
  paraphraseSynthesis: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  suggestion?: string;
}

export function styleKeyToCitationStyle(key: CitationStyleKey): CitationStyle {
  if (key === 'mla9') return 'MLA 9th';
  if (key === 'chicago17') return 'Chicago';
  if (key === 'ieee') return 'IEEE';
  return 'APA 7th Edition';
}

export function toInspectorEntry(citation: SavedCitation): PaperInspectorEntry {
  const snippet = citation.citedSnippets[0];
  const scoreLabel = snippet?.similarityScore ?? '';
  const scoreMatch = scoreLabel.match(/(\d+)\s*%/);
  const scoreNum = scoreMatch ? Number.parseInt(scoreMatch[1] ?? '0', 10) : 0;
  const risk = scoreNum >= 50;
  const quote = snippet?.quote.replace(/^"|"$/g, '') || `No excerpt synced yet for ${citation.title}.`;
  return {
    id: citation.id,
    title: citation.title,
    meta: `${citation.authors} · ${citation.shortVenue} ${String(citation.year)}`,
    shortMeta: `${citation.authors} · ${String(citation.year)} · ${String(citation.citedCount)} citation${citation.citedCount === 1 ? '' : 's'}`,
    doi: citation.issnOrIsbn && citation.issnOrIsbn !== 'N/A' ? `ID: ${citation.issnOrIsbn}` : 'ID: Not recorded',
    location: snippet?.sectionLabel ?? citation.mendeleyFolder,
    excerptPrefix: '"',
    excerptHighlight: quote,
    excerptSuffix: '"',
    match: scoreLabel || 'No match score',
    risk,
    paraphraseConcise: `${citation.authors} (${String(citation.year)}) report findings relevant to "${citation.title}" in ${citation.shortVenue}.`,
    paraphraseSynthesis: `Prior work by ${citation.authors} (${String(citation.year)}) in ${citation.venue} addresses ${citation.title.toLowerCase()}.`,
  };
}

export const EMPTY_INSPECTOR_ENTRY: PaperInspectorEntry = {
  id: '',
  title: 'No saved citations',
  meta: 'Import a .bib or .ris file from Saved citations',
  shortMeta: '0 citations',
  doi: 'ID: None',
  location: 'Library empty',
  excerptPrefix: '',
  excerptHighlight: 'Add or import citations to inspect excerpts and verify entailment.',
  excerptSuffix: '',
  match: '0% match',
  risk: false,
  paraphraseConcise: 'No citation selected.',
  paraphraseSynthesis: 'No citation selected.',
};

export const OUTLINE_ITEMS = [
  'Abstract',
  '1. Introduction',
  '2. Related Work',
  '2.1 Retrieval-Augmented Generation',
  '2.2 Clinical Decision Support',
  '3. Methodology',
  'References',
];

export const OUTLINE_DEFAULT_WIDTH = 240;
export const OUTLINE_MIN_WIDTH = 160;
export const OUTLINE_MAX_WIDTH = 400;
export const INSPECTOR_DEFAULT_WIDTH = 380;
export const INSPECTOR_MIN_WIDTH = 280;
export const INSPECTOR_MAX_WIDTH = 640;
export const ZOOM_MIN = 80;
export const ZOOM_MAX = 140;
export const ZOOM_STEP = 10;

export function outlineSectionId(item: string): string {
  return `section-${item.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
}

export const INITIAL_MESSAGES: ChatMessage[] = [
  {
    id: 'm1',
    role: 'user',
    text: 'Compare Lewis et al. (2020) against our dual-index clinical retriever in Sec 2.1.',
  },
  {
    id: 'm2',
    role: 'assistant',
    text: 'Lewis et al. (2020) conditions generation on a static Wikipedia dense index, whereas your clinical triage pipeline requires temporal guideline versioning.',
    suggestion:
      'RAG models combine a pre-trained parametric seq2seq memory with a non-parametric dense vector index, though clinical triage requires versioned guideline indices (Lewis et al., 2020).',
  },
];
