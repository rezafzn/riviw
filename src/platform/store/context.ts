import { createContext, useContext } from 'react';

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
  page?: string;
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

export interface FolioSettings {
  defaultStyle: CitationStyle;
  mendeleyConnected: boolean;
}

export type UpdateCitationPatch = Partial<Omit<SavedCitation, 'id'>>;

export interface PersistedFolioState {
  files: ManuscriptFile[];
  folders: ProjectFolder[];
  citations: SavedCitation[];
  citationLists: string[];
  activeDocId: string;
  settings: FolioSettings;
}

export interface CreateDocumentInput {
  title: string;
  folder: string;
  style: CitationStyle;
  typstSource?: string;
  abstract?: string;
  wordCount?: number;
}

export type MendeleySyncStatus = 'idle' | 'syncing' | 'synced' | 'error';

export type WorkspaceSyncStatus = 'idle' | 'loading' | 'saving' | 'saved' | 'error';

export interface FolioStoreValue {
  files: ManuscriptFile[];
  folders: ProjectFolder[];
  citations: SavedCitation[];
  citationLists: string[];
  groups: CitationGroup[];
  activeDocId: string;
  settings: FolioSettings;
  mendeleySyncStatus: MendeleySyncStatus;
  mendeleyError: string | null;
  mendeleyLastSyncedAt: string | null;
  workspaceSyncStatus: WorkspaceSyncStatus;
  workspaceSyncError: string | null;
  workspaceLastSyncedAt: string | null;
  setActiveDocId: (id: string) => void;
  createDocument: (input: CreateDocumentInput) => ManuscriptFile;
  createFolder: (input: { name: string; description: string }) => ProjectFolder;
  createCitationList: (name: string) => void;
  importCitations: (incoming: SavedCitation[]) => number;
  assignCitationList: (citationId: string, listName: string) => void;
  updateCitation: (citationId: string, patch: UpdateCitationPatch) => void;
  deleteCitation: (citationId: string) => void;
  upsertCitedSnippet: (citationId: string, snippet: CitedSnippet) => void;
  removeCitedSnippet: (citationId: string, snippetId: string) => void;
  updateDocumentContent: (
    docId: string,
    patch: Partial<Pick<ManuscriptFile, 'title' | 'style' | 'typstSource' | 'abstract' | 'wordCount' | 'citationsCount'>>,
  ) => void;
  updateSettings: (patch: Partial<FolioSettings>) => void;
  connectMendeley: () => Promise<void>;
  disconnectMendeley: () => void;
  syncMendeleyLibrary: () => Promise<boolean>;
  importMendeleyDrafts: () => Promise<ManuscriptFile | null>;
  saveWorkspaceToServer: () => Promise<boolean>;
  loadWorkspaceFromServer: () => Promise<boolean>;
  resetServerWorkspace: () => Promise<boolean>;
  startBlankWorkspace: () => void;
  resetWorkspace: () => void;
}

export const FolioStoreContext = createContext<FolioStoreValue | null>(null);

export function useFolioStore(): FolioStoreValue {
  const ctx = useContext(FolioStoreContext);
  if (!ctx) {
    throw new Error('useFolioStore must be used inside FolioStoreProvider');
  }
  return ctx;
}
