export type EditorMode = 'document' | 'typst';
export type TypstLayoutMode = 'split' | 'code' | 'preview';
export type RibbonTab = 'Home' | 'Insert' | 'Format' | 'Citations' | 'Review';
export type RightSidebarTab = 'citations' | 'assistant';
export type CiteSubTab = 'selected' | 'library';
export type CitationStyleKey = 'apa7' | 'mla9' | 'chicago17' | 'ieee';
export type CiteKey = 'lewis2020' | 'vaswani2017' | 'brown2020' | 'singhal2023';

export interface PaperInspectorEntry {
  id: CiteKey;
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

export const INSPECTOR_PAPERS: Record<CiteKey, PaperInspectorEntry> = {
  lewis2020: {
    id: 'lewis2020',
    title: 'Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks',
    meta: 'Lewis et al. · NeurIPS 2020 · pp. 9459–9474',
    shortMeta: 'Lewis et al. · 2020 · 1 citation',
    doi: 'DOI: 10.5555/3495724.3496517',
    location: 'Section 2.1, p. 2',
    excerptPrefix: '"...',
    excerptHighlight: 'RAG models combine a pre-trained parametric memory with a non-parametric memory',
    excerptSuffix: ' that is a dense vector index of Wikipedia, accessed with a pre-trained neural retriever..."',
    match: '72% match',
    risk: true,
    paraphraseConcise:
      'Retrieval-augmented architectures pair an internal sequence-to-sequence memory with an external dense vector store, using a learned retriever to ground token generation.',
    paraphraseSynthesis:
      'Prior work by Lewis et al. demonstrates that conditioning sequence models on a dense non-parametric index reduces reliance on static parametric weights.',
  },
  vaswani2017: {
    id: 'vaswani2017',
    title: 'Attention Is All You Need',
    meta: 'Vaswani et al. · NeurIPS 2017 · pp. 5998–6008',
    shortMeta: 'Vaswani et al. · 2017 · 1 citation',
    doi: 'DOI: 10.5555/3295222.3295349',
    location: 'Section 3.2, p. 4',
    excerptPrefix: '"...',
    excerptHighlight: 'Self-attention relates different positions of a single sequence',
    excerptSuffix: ' in order to compute a representation of the sequence without recurrence..."',
    match: '18% match',
    risk: false,
    paraphraseConcise:
      'Transformer attention layers capture dependencies across any token distance in parallel, removing sequential recurrence.',
    paraphraseSynthesis:
      'Vaswani et al. established that multi-head self-attention models long-range sequence relationships directly.',
  },
  brown2020: {
    id: 'brown2020',
    title: 'Language Models are Few-Shot Learners',
    meta: 'Brown et al. · NeurIPS 2020 · pp. 1877–1901',
    shortMeta: 'Brown et al. · 2020 · 1 citation',
    doi: 'DOI: 10.5555/3495724.3495883',
    location: 'Section 1, p. 3',
    excerptPrefix: '"...',
    excerptHighlight: 'Scaling up language models greatly improves task-agnostic, few-shot performance',
    excerptSuffix: ', sometimes even reaching competitiveness with prior fine-tuning..."',
    match: '14% match',
    risk: false,
    paraphraseConcise:
      'Larger autoregressive models adapt to new tasks from a handful of in-context demonstrations without gradient updates.',
    paraphraseSynthesis:
      'Brown et al. showed that scale enables robust in-context learning across diverse benchmarks.',
  },
  singhal2023: {
    id: 'singhal2023',
    title: 'Large Language Models Encode Clinical Knowledge',
    meta: 'Singhal et al. · Nature 2023 · pp. 172–180',
    shortMeta: 'Singhal et al. · 2023 · 1 citation',
    doi: 'DOI: 10.1038/s41586-023-06291-2',
    location: 'Results, p. 175',
    excerptPrefix: '"...',
    excerptHighlight: 'Med-PaLM 2 reached 86.5% accuracy on MedQA',
    excerptSuffix: ' when combined with instruction prompt tuning and ensemble refinement..."',
    match: '16% match',
    risk: false,
    paraphraseConcise:
      'Instruction-tuned clinical models reach strong benchmark performance on medical exams when guided by structured reasoning prompts.',
    paraphraseSynthesis:
      'Singhal et al. report substantial gains on clinical QA benchmarks using instruction prompt tuning.',
  },
};

export const STYLE_FORMATS: Record<CitationStyleKey, Record<CiteKey, string>> = {
  apa7: {
    vaswani2017: '(Vaswani et al., 2017)',
    lewis2020: '(Lewis et al., 2020)',
    brown2020: '(Brown et al., 2020)',
    singhal2023: '(Singhal et al., 2023)',
  },
  mla9: {
    vaswani2017: '(Vaswani et al. 5998)',
    lewis2020: '(Lewis et al. 9459)',
    brown2020: '(Brown et al. 1877)',
    singhal2023: '(Singhal et al. 172)',
  },
  chicago17: {
    vaswani2017: '(Vaswani et al. 2017)',
    lewis2020: '(Lewis et al. 2020)',
    brown2020: '(Brown et al. 2020)',
    singhal2023: '(Singhal et al. 2023)',
  },
  ieee: {
    vaswani2017: '[1]',
    lewis2020: '[2]',
    brown2020: '[3]',
    singhal2023: '[4]',
  },
};

export const PAPER_ORDER: readonly CiteKey[] = ['lewis2020', 'vaswani2017', 'brown2020', 'singhal2023'];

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
