import { createContext, useContext, useState, type ReactNode } from 'react';

export type CitationStyle = 'APA 7th Edition' | 'IEEE' | 'Chicago' | 'MLA 9th';

export type IndexTier = 'Q1' | 'Conference' | 'Book';

export type PublicationType = 'Journal' | 'Conference' | 'Book';

export interface ManuscriptFile {
  id: string;
  title: string;
  folder: string;
  style: CitationStyle;
  wordCount: number;
  citationsCount: number;
  updatedAt: string;
  authors: string;
  affiliation: string;
  abstract: string;
  typstSource: string;
}

export interface ProjectFolder {
  id: string;
  name: string;
  description: string;
  manuscriptCount: number;
  citationCount: number;
  updatedAt: string;
  previewFiles: string[];
}

export interface CitedSnippet {
  id: string;
  sectionLabel: string;
  quote: string;
  similarityScore?: string;
}

export interface SavedCitation {
  id: string;
  title: string;
  authors: string;
  year: number;
  venue: string;
  shortVenue: string;
  publisher: string;
  publicationType: PublicationType;
  indexTier: IndexTier;
  listName: string;
  issnOrIsbn: string;
  mendeleyFolder: string;
  citedCount: number;
  lastSynced: string;
  citedSnippets: CitedSnippet[];
  bibtex: string;
}

export interface CitationGroup {
  id: string;
  name: string;
  updatedAt: string;
  paperIds: string[];
}

interface FolioStoreValue {
  files: ManuscriptFile[];
  folders: ProjectFolder[];
  citations: SavedCitation[];
  citationLists: string[];
  groups: CitationGroup[];
  activeDocId: string;
  setActiveDocId: (id: string) => void;
  createDocument: (input: { title: string; folder: string; style: CitationStyle }) => ManuscriptFile;
  createFolder: (input: { name: string; description: string }) => ProjectFolder;
  createCitationList: (name: string) => void;
  assignCitationList: (citationId: string, listName: string) => void;
  updateDocumentContent: (docId: string, patch: Partial<Pick<ManuscriptFile, 'title' | 'style' | 'typstSource' | 'abstract'>>) => void;
}

const initialFiles: ManuscriptFile[] = [
  {
    id: 'clinical-triage-rag',
    title: 'Retrieval-Augmented Reasoning in Clinical Triage.docx',
    folder: 'Clinical RAG',
    style: 'APA 7th Edition',
    wordCount: 2480,
    citationsCount: 18,
    updatedAt: '2m ago',
    authors: 'Dr. Elena Vance, Marcus Chen',
    affiliation: 'Department of Biomedical Informatics, Stanford University',
    abstract:
      'Large language models exhibit strong zero-shot clinical reasoning, yet parametric memory alone remains susceptible to temporal drift and ungrounded assertions in emergency triage. We evaluate a dual-index retrieval architecture against standard closed-book baselines across 1,420 de-identified patient intake vignettes.',
    typstSource:
      '#set page(paper: "us-letter", margin: 1in)\n#set text(font: "Lato", size: 11pt)\n\n= Retrieval-Augmented Reasoning in Clinical Triage: A Comparative Study\n\n*Dr. Elena Vance, Marcus Chen* — Department of Biomedical Informatics, Stanford University\n\n== Abstract\nLarge language models exhibit strong zero-shot clinical reasoning, yet parametric memory alone remains susceptible to temporal drift and ungrounded assertions in emergency triage.',
  },
  {
    id: 'transformer-attention',
    title: 'Transformer Attention in Longitudinal EHR Sequences.docx',
    folder: 'Clinical RAG',
    style: 'IEEE',
    wordCount: 4120,
    citationsCount: 31,
    updatedAt: 'Yesterday',
    authors: 'Dr. Elena Vance',
    affiliation: 'Stanford University',
    abstract:
      'Longitudinal electronic health records present irregular sampling intervals and sparse clinical events that challenge standard fixed-window attention mechanisms.',
    typstSource: '= Transformer Attention in Longitudinal EHR Sequences',
  },
  {
    id: 'nih-r01-aims',
    title: 'NIH R01 Specific Aims — Multimodal Triage.typ',
    folder: 'Grant Proposals',
    style: 'APA 7th Edition',
    wordCount: 1640,
    citationsCount: 12,
    updatedAt: 'Dec 12',
    authors: 'Dr. Elena Vance',
    affiliation: 'Stanford University',
    abstract: 'Specific aims for multimodal clinical triage decision support.',
    typstSource: '= NIH R01 Specific Aims — Multimodal Triage',
  },
  {
    id: 'bm25-dense-retrieval',
    title: 'BM25 vs. Dense Retrieval in Emergency Guidelines.typ',
    folder: 'Clinical RAG',
    style: 'IEEE',
    wordCount: 3890,
    citationsCount: 24,
    updatedAt: 'Dec 9',
    authors: 'Dr. Elena Vance, Priya Nair',
    affiliation: 'Stanford University',
    abstract: 'Benchmarking sparse lexical and dense vector retrieval over emergency medicine guidelines.',
    typstSource: '= BM25 vs. Dense Retrieval in Emergency Guidelines',
  },
  {
    id: 'sedimentary-basins-review',
    title: 'Peer Review: LLM Calibration in Acute Care.docx',
    folder: 'Peer Reviews',
    style: 'Chicago',
    wordCount: 1180,
    citationsCount: 8,
    updatedAt: 'Dec 4',
    authors: 'Dr. Elena Vance',
    affiliation: 'Stanford University',
    abstract: 'Structured peer review evaluating calibration metrics in acute-care language models.',
    typstSource: '= Peer Review: LLM Calibration in Acute Care',
  },
  {
    id: 'ethics-appendix',
    title: 'Ethics & Auditability Appendix — Bedside AI Trials.docx',
    folder: 'Archive',
    style: 'APA 7th Edition',
    wordCount: 1450,
    citationsCount: 14,
    updatedAt: 'Nov 28',
    authors: 'Dr. Elena Vance',
    affiliation: 'Stanford University',
    abstract: 'Auditability and IRB compliance documentation for bedside AI trials.',
    typstSource: '= Ethics & Auditability Appendix — Bedside AI Trials',
  },
];

const initialFolders: ProjectFolder[] = [
  {
    id: 'clinical-rag',
    name: 'Clinical RAG',
    description: '3 manuscripts · 73 citations',
    manuscriptCount: 3,
    citationCount: 73,
    updatedAt: 'Dec 16',
    previewFiles: [
      'Retrieval-Augmented Reasoning in Clinical Triage.docx',
      'Transformer Attention in Longitudinal EHR Sequences.docx',
    ],
  },
  {
    id: 'grant-proposals',
    name: 'Grant Proposals',
    description: '1 manuscript · 12 citations',
    manuscriptCount: 1,
    citationCount: 12,
    updatedAt: 'Dec 12',
    previewFiles: ['NIH R01 Specific Aims — Multimodal Triage.typ'],
  },
  {
    id: 'peer-reviews',
    name: 'Peer Reviews',
    description: '1 manuscript · 8 citations',
    manuscriptCount: 1,
    citationCount: 8,
    updatedAt: 'Dec 4',
    previewFiles: ['Peer Review: LLM Calibration in Acute Care.docx'],
  },
  {
    id: 'archive',
    name: 'Archive',
    description: '1 manuscript · 14 citations',
    manuscriptCount: 1,
    citationCount: 14,
    updatedAt: 'Nov 28',
    previewFiles: ['Ethics & Auditability Appendix — Bedside AI Trials.docx'],
  },
];

const initialCitations: SavedCitation[] = [
  {
    id: 'lewis-2020',
    title: 'Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks',
    authors: 'Lewis, P., Perez, E., et al.',
    year: 2020,
    venue: 'Advances in Neural Information Processing Systems (NeurIPS)',
    shortVenue: 'NeurIPS',
    publisher: 'NEURIPS',
    publicationType: 'Conference',
    indexTier: 'Conference',
    listName: 'Clinical RAG Core',
    issnOrIsbn: '1049-5258',
    mendeleyFolder: 'Clinical RAG / Core',
    citedCount: 3,
    lastSynced: 'Today, 10:14',
    citedSnippets: [
      {
        id: 'snip-1',
        sectionLabel: 'Sec 2.1 · Retrieval-Augmented Generation',
        quote:
          '"RAG models combine a pre-trained parametric memory with a non-parametric dense vector index of Wikipedia..."',
        similarityScore: '77% similarity (p. 2)',
      },
    ],
    bibtex:
      '@inproceedings{lewis2020rag,\n  title={Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks},\n  author={Lewis, Patrick and Perez, Ethan and others},\n  booktitle={NeurIPS},\n  year={2020}\n}',
  },
  {
    id: 'singhal-2023',
    title: 'Large Language Models Encode Clinical Knowledge',
    authors: 'Singhal, K., Azizi, S., et al.',
    year: 2023,
    venue: 'Nature',
    shortVenue: 'Nature',
    publisher: 'SPRINGER NATURE',
    publicationType: 'Journal',
    indexTier: 'Q1',
    listName: 'Clinical RAG Core',
    issnOrIsbn: '1476-4687',
    mendeleyFolder: 'Clinical RAG / Core',
    citedCount: 2,
    lastSynced: 'Today, 10:14',
    citedSnippets: [
      {
        id: 'snip-2',
        sectionLabel: 'Sec 2.2 · Clinical Decision Support',
        quote:
          '"Instruction-tuned medical models achieve expert-level accuracy on standardized licensing exams..."',
        similarityScore: '84% similarity (p. 4)',
      },
    ],
    bibtex:
      '@article{singhal2023clinical,\n  title={Large Language Models Encode Clinical Knowledge},\n  author={Singhal, Karan and Azizi, Shekoofeh and others},\n  journal={Nature},\n  year={2023}\n}',
  },
  {
    id: 'patel-2024',
    title: 'Hybrid Retrieval for Emergency Triage Protocols',
    authors: 'Patel, R., Nguyen, T., et al.',
    year: 2024,
    venue: 'Journal of Biomedical Informatics',
    shortVenue: 'J. Biomed. Inform.',
    publisher: 'ELSEVIER',
    publicationType: 'Journal',
    indexTier: 'Q1',
    listName: 'Triage Benchmarks',
    issnOrIsbn: '1532-0464',
    mendeleyFolder: 'Clinical RAG / Triage',
    citedCount: 2,
    lastSynced: 'Yesterday',
    citedSnippets: [],
    bibtex:
      '@article{patel2024hybrid,\n  title={Hybrid Retrieval for Emergency Triage Protocols},\n  author={Patel, R. and Nguyen, T.},\n  journal={Journal of Biomedical Informatics},\n  year={2024}\n}',
  },
  {
    id: 'kim-2023',
    title: 'Auditability in Automated Clinical Decision Support',
    authors: 'Kim, S., Alverez, M., et al.',
    year: 2023,
    venue: 'IEEE Journal of Biomedical and Health Informatics',
    shortVenue: 'IEEE J. Biomed. Health Inform.',
    publisher: 'IEEE',
    publicationType: 'Journal',
    indexTier: 'Q1',
    listName: 'Triage Benchmarks',
    issnOrIsbn: '2168-2194',
    mendeleyFolder: 'Clinical RAG / Triage',
    citedCount: 1,
    lastSynced: 'Yesterday',
    citedSnippets: [],
    bibtex:
      '@article{kim2023auditability,\n  title={Auditability in Automated Clinical Decision Support},\n  author={Kim, S. and Alverez, M.},\n  journal={IEEE JBHI},\n  year={2023}\n}',
  },
  {
    id: 'vaswani-2017',
    title: 'Attention Is All You Need',
    authors: 'Vaswani, A., Shazeer, N., et al.',
    year: 2017,
    venue: 'Advances in Neural Information Processing Systems (NeurIPS)',
    shortVenue: 'NeurIPS',
    publisher: 'NEURIPS',
    publicationType: 'Conference',
    indexTier: 'Conference',
    listName: 'To Read Later',
    issnOrIsbn: '1049-5258',
    mendeleyFolder: 'Foundations',
    citedCount: 3,
    lastSynced: 'Today, 10:14',
    citedSnippets: [
      {
        id: 'snip-3',
        sectionLabel: 'Sec 1 · Introduction',
        quote:
          '"Self-attention mechanisms allow transformer architectures to model long-range dependencies..."',
        similarityScore: '89% similarity (p. 1)',
      },
    ],
    bibtex:
      '@inproceedings{vaswani2017attention,\n  title={Attention Is All You Need},\n  author={Vaswani, Ashish and Shazeer, Noam and others},\n  booktitle={NeurIPS},\n  year={2017}\n}',
  },
  {
    id: 'brown-2020',
    title: 'Language Models are Few-Shot Learners',
    authors: 'Brown, T., Mann, B., et al.',
    year: 2020,
    venue: 'Advances in Neural Information Processing Systems (NeurIPS)',
    shortVenue: 'NeurIPS',
    publisher: 'NEURIPS',
    publicationType: 'Conference',
    indexTier: 'Conference',
    listName: 'To Read Later',
    issnOrIsbn: '1049-5258',
    mendeleyFolder: 'Foundations',
    citedCount: 2,
    lastSynced: 'Dec 12',
    citedSnippets: [],
    bibtex:
      '@inproceedings{brown2020fewshot,\n  title={Language Models are Few-Shot Learners},\n  author={Brown, Tom and Mann, Benjamin and others},\n  booktitle={NeurIPS},\n  year={2020}\n}',
  },
];

const initialCitationLists = ['Clinical RAG Core', 'Triage Benchmarks', 'To Read Later'];

const FolioStoreContext = createContext<FolioStoreValue | null>(null);

export function FolioStoreProvider({ children }: { children: ReactNode }) {
  const [files, setFiles] = useState<ManuscriptFile[]>(initialFiles);
  const [folders, setFolders] = useState<ProjectFolder[]>(initialFolders);
  const [citations, setCitations] = useState<SavedCitation[]>(initialCitations);
  const [citationLists, setCitationLists] = useState<string[]>(initialCitationLists);
  const [activeDocId, setActiveDocId] = useState<string>(initialFiles[0]?.id ?? 'clinical-triage-rag');

  const createDocument = (input: { title: string; folder: string; style: CitationStyle }): ManuscriptFile => {
    const cleanTitle = input.title.trim() || 'Untitled Manuscript.docx';
    const slug = cleanTitle
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const id = `${slug || 'untitled'}-${String(Date.now()).slice(-4)}`;
    const newFile: ManuscriptFile = {
      id,
      title: cleanTitle,
      folder: input.folder,
      style: input.style,
      wordCount: 0,
      citationsCount: 0,
      updatedAt: 'Just now',
      authors: 'Dr. Elena Vance',
      affiliation: 'Department of Biomedical Informatics, Stanford University',
      abstract: '',
      typstSource: `= ${cleanTitle.replace(/\.(docx|typ|tex|md)$/i, '')}\n\n`,
    };
    setFiles((prev) => [newFile, ...prev]);
    setActiveDocId(id);
    return newFile;
  };

  const createFolder = (input: { name: string; description: string }): ProjectFolder => {
    const cleanName = input.name.trim() || 'New Folder';
    const newFolder: ProjectFolder = {
      id: `${cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${String(Date.now()).slice(-4)}`,
      name: cleanName,
      description: input.description.trim() || '0 manuscripts · 0 citations',
      manuscriptCount: 0,
      citationCount: 0,
      updatedAt: 'Just now',
      previewFiles: [],
    };
    setFolders((prev) => [newFolder, ...prev]);
    return newFolder;
  };

  const createCitationList = (name: string): void => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setCitationLists((prev) => (prev.includes(trimmed) ? prev : [...prev, trimmed]));
  };

  const assignCitationList = (citationId: string, listName: string): void => {
    setCitations((prev) =>
      prev.map((c) => (c.id === citationId ? { ...c, listName } : c)),
    );
  };

  const updateDocumentContent = (
    docId: string,
    patch: Partial<Pick<ManuscriptFile, 'title' | 'style' | 'typstSource' | 'abstract'>>,
  ): void => {
    setFiles((prev) =>
      prev.map((file) =>
        file.id === docId
          ? {
              ...file,
              ...patch,
              updatedAt: 'Just now',
            }
          : file,
      ),
    );
  };

  const groups: CitationGroup[] = citationLists.map((name) => ({
    id: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
    name,
    updatedAt: name === 'Clinical RAG Core' ? 'Updated today' : name === 'Triage Benchmarks' ? 'Updated 2d ago' : 'Updated Dec 12',
    paperIds: citations.filter((c) => c.listName === name).map((c) => c.id),
  }));

  return (
    <FolioStoreContext.Provider
      value={{
        files,
        folders,
        citations,
        citationLists,
        groups,
        activeDocId,
        setActiveDocId,
        createDocument,
        createFolder,
        createCitationList,
        assignCitationList,
        updateDocumentContent,
      }}
    >
      {children}
    </FolioStoreContext.Provider>
  );
}

export function useFolioStore(): FolioStoreValue {
  const ctx = useContext(FolioStoreContext);
  if (!ctx) {
    throw new Error('useFolioStore must be used inside FolioStoreProvider');
  }
  return ctx;
}
