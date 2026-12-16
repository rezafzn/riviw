import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { FolioStoreProvider, ROUTES } from '../../platform';
import { CitationTablePage } from './index';

function renderTable() {
  return render(
    <MemoryRouter initialEntries={['/editor/clinical-triage-rag/citations']}>
      <FolioStoreProvider>
        <Routes>
          <Route path={ROUTES.citationTable} element={<CitationTablePage />} />
        </Routes>
      </FolioStoreProvider>
    </MemoryRouter>,
  );
}

describe('CitationTablePage', () => {
  it('renders summary metrics, source table, and selected source drawer', () => {
    renderTable();
    expect(screen.getByRole('heading', { name: 'Citation & Source Table' })).toBeInTheDocument();
    expect(screen.getByText('TOTAL REFERENCES')).toBeInTheDocument();
    expect(screen.getByLabelText('Selected source details')).toBeInTheDocument();
  });

  it('toggles publisher display, filters sources, and syncs Mendeley', async () => {
    const user = userEvent.setup();
    renderTable();

    await user.click(screen.getByRole('button', { name: 'Name' }));
    expect(screen.getAllByText('NEURIPS').length).toBeGreaterThan(0);

    await user.click(screen.getByRole('button', { name: 'Sync Mendeley' }));
    expect(screen.getByRole('button', { name: 'Synced Mendeley' })).toBeInTheDocument();

    await user.type(screen.getByLabelText('Search sources'), 'zzzzzz');
    expect(screen.getByText('No matching sources')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Reset filters' }));
    expect(screen.getByText('Nature')).toBeInTheDocument();
  });
});
