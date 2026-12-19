import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { FolioStoreProvider, ROUTES } from './platform';
import { CitationGroupsPage } from './features/citation-groups';
import { CitationTablePage } from './features/citation-table';
import { DocumentEditorPage } from './features/document-editor';
import { FoldersPage } from './features/folders';
import { OpenManuscriptPage } from './features/open-manuscript';
import { SavedCitationsPage } from './features/saved-citations';
import { WorkspaceFilesPage } from './features/workspace-files';

export function App() {
  return (
    <FolioStoreProvider>
      <BrowserRouter>
        <Routes>
          <Route path={ROUTES.workspace} element={<WorkspaceFilesPage />} />
          <Route path={ROUTES.open} element={<OpenManuscriptPage />} />
          <Route path={ROUTES.folders} element={<FoldersPage />} />
          <Route path={ROUTES.savedCitations} element={<SavedCitationsPage />} />
          <Route path={ROUTES.citationsTable} element={<CitationTablePage />} />
          <Route path={ROUTES.citationGroups} element={<CitationGroupsPage />} />
          <Route path={ROUTES.editor} element={<DocumentEditorPage />} />
          <Route path={ROUTES.citationTable} element={<CitationTablePage />} />
          <Route path={ROUTES.mendeleyCallback} element={<WorkspaceFilesPage />} />
          <Route path="*" element={<Navigate to={ROUTES.workspace} replace />} />
        </Routes>
      </BrowserRouter>
    </FolioStoreProvider>
  );
}
