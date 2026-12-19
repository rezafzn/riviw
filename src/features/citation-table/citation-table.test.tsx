import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi } from 'vitest';
import { FolioStoreProvider, ROUTES, setStoredMendeleyToken } from '../../platform';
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

    setStoredMendeleyToken('test-mendeley-token');
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ citations: [], syncedAt: '2026-12-17T00:00:00Z' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    await user.click(screen.getByRole('button', { name: 'Sync Mendeley' }));
    expect(await screen.findByRole('button', { name: 'Synced Mendeley' })).toBeInTheDocument();
    fetchSpy.mockRestore();
    setStoredMendeleyToken(null);

    await user.type(screen.getByLabelText('Search sources'), 'zzzzzz');
    expect(screen.getByText('No matching sources')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Reset filters' }));
    expect(screen.getByText('Nature')).toBeInTheDocument();
  });
});
