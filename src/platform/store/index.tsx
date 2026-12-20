import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  MendeleyApiError,
  exchangeMendeleyCode,
  fetchMendeleyDocuments,
  getMendeleyAuthUrl,
  getStoredMendeleyRefreshToken,
  getStoredMendeleyToken,
  refreshMendeleyToken,
  setStoredMendeleyRefreshToken,
  setStoredMendeleyToken,
} from '../integrations/mendeley';
import { buildBibtexEntry, getCitationBibtexKey } from '../citations';
import { loadRemoteWorkspace, resetRemoteWorkspace, saveRemoteWorkspace } from '../integrations/workspace';
import {
  FolioStoreContext,
  type CitationGroup,
  type CitedSnippet,
  type CreateDocumentInput,
  type FolioSettings,
  type ManuscriptFile,
  type MendeleySyncStatus,
  type PersistedFolioState,
  type ProjectFolder,
  type SavedCitation,
  type UpdateCitationPatch,
  type WorkspaceSyncStatus,
} from './context';

const STORAGE_KEY = 'folio:v1:state';
const AUTO_SAVE_DEBOUNCE_MS = 400;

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

const initialSettings: FolioSettings = {
  defaultStyle: 'APA 7th Edition',
  mendeleyConnected: true,
};

function loadInitialState(): PersistedFolioState {
  const fallback: PersistedFolioState = {
    files: initialFiles,
    folders: initialFolders,
    citations: initialCitations,
    citationLists: initialCitationLists,
    activeDocId: initialFiles[0]?.id ?? 'clinical-triage-rag',
    settings: initialSettings,
  };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PersistedFolioState>;
    return {
      files: Array.isArray(parsed.files) ? parsed.files : fallback.files,
      folders: Array.isArray(parsed.folders) ? parsed.folders : fallback.folders,
      citations: Array.isArray(parsed.citations) ? parsed.citations : fallback.citations,
      citationLists: Array.isArray(parsed.citationLists) ? parsed.citationLists : fallback.citationLists,
      activeDocId: typeof parsed.activeDocId === 'string' ? parsed.activeDocId : fallback.activeDocId,
      settings: parsed.settings ?? fallback.settings,
    };
  } catch {
    return fallback;
  }
}

export function FolioStoreProvider({ children }: { children: ReactNode }) {
  const [initial] = useState<PersistedFolioState>(loadInitialState);
  const [files, setFiles] = useState<ManuscriptFile[]>(initial.files);
  const [folders, setFolders] = useState<ProjectFolder[]>(initial.folders);
  const [citations, setCitations] = useState<SavedCitation[]>(initial.citations);
  const [citationLists, setCitationLists] = useState<string[]>(initial.citationLists);
  const [activeDocId, setActiveDocId] = useState<string>(initial.activeDocId);
  const [settings, setSettings] = useState<FolioSettings>(initial.settings);
  const [mendeleySyncStatus, setMendeleySyncStatus] = useState<MendeleySyncStatus>('idle');
  const [mendeleyError, setMendeleyError] = useState<string | null>(null);
  const [mendeleyLastSyncedAt, setMendeleyLastSyncedAt] = useState<string | null>(null);
  const [workspaceSyncStatus, setWorkspaceSyncStatus] = useState<WorkspaceSyncStatus>('idle');
  const [workspaceSyncError, setWorkspaceSyncError] = useState<string | null>(null);
  const [workspaceLastSyncedAt, setWorkspaceLastSyncedAt] = useState<string | null>(null);
  const hydratedRef = useRef(false);
  const skipNextAutoSaveRef = useRef(false);
  const lastPersistedJsonRef = useRef<string | null>(null);
  const autoSaveAbortRef = useRef<AbortController | null>(null);
  const initialSnapshotRef = useRef<string>(
    JSON.stringify({
      files: initial.files,
      folders: initial.folders,
      citations: initial.citations,
      citationLists: initial.citationLists,
      activeDocId: initial.activeDocId,
      settings: initial.settings,
    }),
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadRemoteWorkspace(controller.signal)
      .then((remote) => {
        if (controller.signal.aborted) return;
        if (remote.state) {
          skipNextAutoSaveRef.current = true;
          lastPersistedJsonRef.current = JSON.stringify(remote.state);
          setFiles(remote.state.files);
          setFolders(remote.state.folders);
          setCitations(remote.state.citations);
          setCitationLists(remote.state.citationLists);
          setActiveDocId(remote.state.activeDocId);
          setSettings(remote.state.settings);
          setWorkspaceLastSyncedAt(remote.updatedAt);
          setWorkspaceSyncStatus('saved');
        } else {
          lastPersistedJsonRef.current = initialSnapshotRef.current;
        }
        hydratedRef.current = true;
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        lastPersistedJsonRef.current = initialSnapshotRef.current;
        hydratedRef.current = true;
      });
    return () => {
      controller.abort();
    };
  }, []);

  useEffect(() => {
    try {
      const payload: PersistedFolioState = {
        files,
        folders,
        citations,
        citationLists,
        activeDocId,
        settings,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      return;
    }
  }, [files, folders, citations, citationLists, activeDocId, settings]);

  useEffect(() => {
    if (!hydratedRef.current) return;
    const payload: PersistedFolioState = {
      files,
      folders,
      citations,
      citationLists,
      activeDocId,
      settings,
    };
    const snapshot = JSON.stringify(payload);
    if (skipNextAutoSaveRef.current) {
      skipNextAutoSaveRef.current = false;
      return;
    }
    if (snapshot === lastPersistedJsonRef.current) return;

    autoSaveAbortRef.current?.abort();
    const timer = window.setTimeout(() => {
      const controller = new AbortController();
      autoSaveAbortRef.current = controller;
      setWorkspaceSyncStatus('saving');
      setWorkspaceSyncError(null);
      void saveRemoteWorkspace(payload, controller.signal)
        .then((saved) => {
          if (controller.signal.aborted) return;
          lastPersistedJsonRef.current = snapshot;
          setWorkspaceLastSyncedAt(saved.updatedAt);
          setWorkspaceSyncStatus('saved');
        })
        .catch((err: unknown) => {
          if (controller.signal.aborted) return;
          setWorkspaceSyncStatus('error');
          setWorkspaceSyncError(err instanceof Error ? err.message : 'Failed to auto-save workspace to server.');
        });
    }, AUTO_SAVE_DEBOUNCE_MS);

    return () => {
      window.clearTimeout(timer);
      autoSaveAbortRef.current?.abort();
    };
  }, [files, folders, citations, citationLists, activeDocId, settings]);

  const createDocument = (input: CreateDocumentInput): ManuscriptFile => {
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
      wordCount: input.wordCount ?? 0,
      citationsCount: 0,
      updatedAt: 'Just now',
      authors: 'Dr. Elena Vance',
      affiliation: 'Department of Biomedical Informatics, Stanford University',
      abstract: input.abstract ?? '',
      typstSource: input.typstSource ?? `= ${cleanTitle.replace(/\.(docx|typ|tex|md)$/i, '')}\n\n`,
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

  const importCitations = (incoming: SavedCitation[]): number => {
    if (incoming.length === 0) return 0;
    const existingIds = new Set(citations.map((c) => c.id));
    const existingTitleYears = new Set(
      citations.map((c) => `${c.title.trim().toLowerCase()}::${String(c.year)}`),
    );
    const uniqueIncoming: SavedCitation[] = [];
    for (const item of incoming) {
      const titleYear = `${item.title.trim().toLowerCase()}::${String(item.year)}`;
      if (existingIds.has(item.id) || existingTitleYears.has(titleYear)) {
        continue;
      }
      existingIds.add(item.id);
      existingTitleYears.add(titleYear);
      uniqueIncoming.push(item);
    }
    if (uniqueIncoming.length === 0) return 0;
    setCitations((prev) => [...uniqueIncoming, ...prev]);
    const incomingLists = Array.from(new Set(uniqueIncoming.map((c) => c.listName).filter(Boolean)));
    if (incomingLists.length > 0) {
      setCitationLists((prev) => {
        const merged = [...prev];
        for (const listName of incomingLists) {
          if (!merged.includes(listName)) {
            merged.push(listName);
          }
        }
        return merged;
      });
    }
    return uniqueIncoming.length;
  };

  const assignCitationList = (citationId: string, listName: string): void => {
    setCitations((prev) =>
      prev.map((c) => (c.id === citationId ? { ...c, listName } : c)),
    );
  };

  const updateCitation = (citationId: string, patch: UpdateCitationPatch): void => {
    const bibtexFieldsPatched =
      patch.title !== undefined ||
      patch.authors !== undefined ||
      patch.year !== undefined ||
      patch.venue !== undefined ||
      patch.publisher !== undefined ||
      patch.publicationType !== undefined ||
      patch.issnOrIsbn !== undefined;

    setCitations((prev) =>
      prev.map((c) => {
        if (c.id !== citationId) return c;
        const merged: SavedCitation = {
          ...c,
          ...patch,
          ...(patch.venue !== undefined && patch.shortVenue === undefined
            ? { shortVenue: patch.venue.trim().slice(0, 24) || c.shortVenue }
            : {}),
        };
        const bibtex =
          patch.bibtex === undefined && bibtexFieldsPatched
            ? buildBibtexEntry({ ...merged, bibtex: '' }, getCitationBibtexKey(c))
            : merged.bibtex;
        return { ...merged, bibtex };
      }),
    );

    const nextListName = patch.listName?.trim();
    if (nextListName) {
      setCitationLists((prev) => (prev.includes(nextListName) ? prev : [...prev, nextListName]));
    }
  };

  const deleteCitation = (citationId: string): void => {
    setCitations((prev) => prev.filter((c) => c.id !== citationId));
  };

  const upsertCitedSnippet = (citationId: string, snippet: CitedSnippet): void => {
    const normalizedId = snippet.id.trim() || `snip-${String(Date.now())}`;
    const normalizedSnippet: CitedSnippet = {
      id: normalizedId,
      sectionLabel: snippet.sectionLabel,
      quote: snippet.quote,
      ...(snippet.similarityScore !== undefined ? { similarityScore: snippet.similarityScore } : {}),
      ...(snippet.page !== undefined ? { page: snippet.page } : {}),
    };
    setCitations((prev) =>
      prev.map((c) => {
        if (c.id !== citationId) return c;
        const exists = c.citedSnippets.some((s) => s.id === normalizedId);
        return {
          ...c,
          citedSnippets: exists
            ? c.citedSnippets.map((s) => (s.id === normalizedId ? normalizedSnippet : s))
            : [...c.citedSnippets, normalizedSnippet],
        };
      }),
    );
  };

  const removeCitedSnippet = (citationId: string, snippetId: string): void => {
    setCitations((prev) =>
      prev.map((c) =>
        c.id === citationId
          ? { ...c, citedSnippets: c.citedSnippets.filter((s) => s.id !== snippetId) }
          : c,
      ),
    );
  };

  const updateDocumentContent = (
    docId: string,
    patch: Partial<Pick<ManuscriptFile, 'title' | 'style' | 'typstSource' | 'abstract' | 'wordCount' | 'citationsCount'>>,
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

  const updateSettings = (patch: Partial<FolioSettings>): void => {
    setSettings((prev) => ({ ...prev, ...patch }));
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    if (!code || !window.location.pathname.includes('/oauth/mendeley/callback')) {
      return;
    }
    void exchangeMendeleyCode(code)
      .then((token) => {
        setStoredMendeleyToken(token.accessToken);
        if (token.refreshToken) {
          setStoredMendeleyRefreshToken(token.refreshToken);
        }
        setSettings((prev) => ({ ...prev, mendeleyConnected: true }));
        setMendeleyError(null);
        window.history.replaceState({}, document.title, '/');
      })
      .catch((err: unknown) => {
        setMendeleySyncStatus('error');
        setMendeleyError(err instanceof Error ? err.message : 'Mendeley OAuth callback failed.');
      });
  }, []);

  const connectMendeley = async (): Promise<void> => {
    setMendeleyError(null);
    try {
      const { url } = await getMendeleyAuthUrl();
      window.location.assign(url);
    } catch (err) {
      setMendeleySyncStatus('error');
      setMendeleyError(err instanceof Error ? err.message : 'Failed to start Mendeley OAuth.');
    }
  };

  const disconnectMendeley = (): void => {
    setStoredMendeleyToken(null);
    setStoredMendeleyRefreshToken(null);
    setSettings((prev) => ({ ...prev, mendeleyConnected: false }));
    setMendeleySyncStatus('idle');
    setMendeleyError(null);
  };

  const syncMendeleyLibrary = async (): Promise<boolean> => {
    const token = getStoredMendeleyToken();
    if (!token) {
      setMendeleySyncStatus('error');
      setMendeleyError('Mendeley OAuth token not found. Connect your Mendeley account in Workspace settings.');
      return false;
    }
    setMendeleySyncStatus('syncing');
    setMendeleyError(null);
    try {
      let result;
      try {
        result = await fetchMendeleyDocuments(token);
      } catch (err) {
        const refresh = getStoredMendeleyRefreshToken();
        if (err instanceof MendeleyApiError && err.status === 401 && refresh) {
          const refreshed = await refreshMendeleyToken(refresh);
          setStoredMendeleyToken(refreshed.accessToken);
          if (refreshed.refreshToken) {
            setStoredMendeleyRefreshToken(refreshed.refreshToken);
          }
          result = await fetchMendeleyDocuments(refreshed.accessToken);
        } else {
          throw err;
        }
      }
      if (result.citations.length > 0) {
        setCitations((prev) => {
          const existingIds = new Set(prev.map((c) => c.id));
          const incoming = result.citations.filter((c) => !existingIds.has(c.id));
          return [...incoming, ...prev];
        });
        setCitationLists((prev) => (prev.includes('Mendeley Synced') ? prev : [...prev, 'Mendeley Synced']));
      }
      setSettings((prev) => ({ ...prev, mendeleyConnected: true }));
      setMendeleyLastSyncedAt(result.syncedAt);
      setMendeleySyncStatus('synced');
      return true;
    } catch (err) {
      setMendeleySyncStatus('error');
      setMendeleyError(err instanceof Error ? err.message : 'Failed to sync Mendeley library.');
      return false;
    }
  };

  const importMendeleyDrafts = async (): Promise<ManuscriptFile | null> => {
    const synced = await syncMendeleyLibrary();
    if (!synced) {
      return null;
    }
    return createDocument({
      title: 'Mendeley Cloud Draft.docx',
      folder: folders[0]?.name ?? 'Clinical RAG',
      style: settings.defaultStyle,
    });
  };

  const saveWorkspaceToServer = async (): Promise<boolean> => {
    setWorkspaceSyncStatus('saving');
    setWorkspaceSyncError(null);
    const payload: PersistedFolioState = {
      files,
      folders,
      citations,
      citationLists,
      activeDocId,
      settings,
    };
    try {
      const saved = await saveRemoteWorkspace(payload);
      lastPersistedJsonRef.current = JSON.stringify(payload);
      setWorkspaceLastSyncedAt(saved.updatedAt);
      setWorkspaceSyncStatus('saved');
      return true;
    } catch (err) {
      setWorkspaceSyncStatus('error');
      setWorkspaceSyncError(err instanceof Error ? err.message : 'Failed to save workspace to server.');
      return false;
    }
  };

  const loadWorkspaceFromServer = async (): Promise<boolean> => {
    setWorkspaceSyncStatus('loading');
    setWorkspaceSyncError(null);
    try {
      const remote = await loadRemoteWorkspace();
      if (remote.state) {
        skipNextAutoSaveRef.current = true;
        lastPersistedJsonRef.current = JSON.stringify(remote.state);
        setFiles(remote.state.files);
        setFolders(remote.state.folders);
        setCitations(remote.state.citations);
        setCitationLists(remote.state.citationLists);
        setActiveDocId(remote.state.activeDocId);
        setSettings(remote.state.settings);
        setWorkspaceLastSyncedAt(remote.updatedAt);
      }
      setWorkspaceSyncStatus('saved');
      return Boolean(remote.state);
    } catch (err) {
      setWorkspaceSyncStatus('error');
      setWorkspaceSyncError(err instanceof Error ? err.message : 'Failed to load workspace from server.');
      return false;
    }
  };

  const resetServerWorkspace = async (): Promise<boolean> => {
    setWorkspaceSyncStatus('saving');
    setWorkspaceSyncError(null);
    try {
      await resetRemoteWorkspace();
      lastPersistedJsonRef.current = null;
      setWorkspaceLastSyncedAt(null);
      setWorkspaceSyncStatus('idle');
      return true;
    } catch (err) {
      setWorkspaceSyncStatus('error');
      setWorkspaceSyncError(err instanceof Error ? err.message : 'Failed to reset server workspace.');
      return false;
    }
  };

  const startBlankWorkspace = (): void => {
    setFiles([]);
    setFolders([]);
    setCitations([]);
    setCitationLists([]);
    setActiveDocId('');
  };

  const resetWorkspace = (): void => {
    setFiles(initialFiles);
    setFolders(initialFolders);
    setCitations(initialCitations);
    setCitationLists(initialCitationLists);
    setActiveDocId(initialFiles[0]?.id ?? 'clinical-triage-rag');
    setSettings(initialSettings);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      return;
    }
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
        settings,
        mendeleySyncStatus,
        mendeleyError,
        mendeleyLastSyncedAt,
        workspaceSyncStatus,
        workspaceSyncError,
        workspaceLastSyncedAt,
        setActiveDocId,
        createDocument,
        createFolder,
        createCitationList,
        importCitations,
        assignCitationList,
        updateCitation,
        deleteCitation,
        upsertCitedSnippet,
        removeCitedSnippet,
        updateDocumentContent,
        updateSettings,
        connectMendeley,
        disconnectMendeley,
        syncMendeleyLibrary,
        importMendeleyDrafts,
        saveWorkspaceToServer,
        loadWorkspaceFromServer,
        resetServerWorkspace,
        startBlankWorkspace,
        resetWorkspace,
      }}
    >
      {children}
    </FolioStoreContext.Provider>
  );
}
