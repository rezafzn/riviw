import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { FolioStoreProvider, ROUTES } from './platform';
import { WorkspaceFilesPage } from './features/workspace-files';

export function App() {
  return (
    <FolioStoreProvider>
      <BrowserRouter>
        <Routes>
          <Route path={ROUTES.workspace} element={<WorkspaceFilesPage />} />
        </Routes>
      </BrowserRouter>
    </FolioStoreProvider>
  );
}
