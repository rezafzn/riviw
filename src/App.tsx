import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ROUTES } from './platform';
import { WorkspaceFilesPage } from './features/workspace-files';

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path={ROUTES.workspace} element={<WorkspaceFilesPage />} />
      </Routes>
    </BrowserRouter>
  );
}
