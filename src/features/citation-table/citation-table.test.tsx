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

  it('renders universal workspace citation table when opened without docId', () => {
    render(
      <MemoryRouter initialEntries={[ROUTES.citationsTable]}>
        <FolioStoreProvider>
          <Routes>
            <Route path={ROUTES.citationsTable} element={<CitationTablePage />} />
          </Routes>
        </FolioStoreProvider>
      </MemoryRouter>,
    );
    expect(screen.getByText('All Workspace Citations')).toBeInTheDocument();
    expect(screen.getByText('Total cited references across workspace')).toBeInTheDocument();
    expect(
      screen.queryByText('Retrieval-Augmented Reasoning in Clinical Triage.docx'),
    ).not.toBeInTheDocument();
  });

  it('filters per-document citations by @key markers present in typstSource', () => {
    window.localStorage.setItem(
      'folio:v1:state',
      JSON.stringify({
        files: [
          {
            id: 'scoped-doc',
            title: 'Scoped Draft.typ',
            folder: 'Clinical RAG',
            style: 'IEEE',
            wordCount: 100,
            citationsCount: 1,
            updatedAt: 'Now',
            authors: 'Dr. Test',
            affiliation: 'Lab',
            abstract: 'Test',
            typstSource: '= Scoped Draft\n\nGrounded by @singhal2023.',
          },
        ],
        folders: [],
        citations: [
          {
            id: 'lewis2020',
            title: 'Retrieval-Augmented Generation',
            authors: 'Lewis et al.',
            year: 2020,
            venue: 'NeurIPS',
            shortVenue: 'NEURIPS',
            publisher: 'NeurIPS',
            publicationType: 'Conference',
            indexTier: 'Conference',
            listName: 'Core',
            issnOrIsbn: '0000',
            mendeleyFolder: 'RAG',
            citedCount: 100,
            lastSynced: 'Now',
            citedSnippets: [],
            bibtex: '@inproceedings{lewis2020, title={RAG}}',
          },
          {
            id: 'singhal2023',
            title: 'Large Language Models Encode Clinical Knowledge',
            authors: 'Singhal et al.',
            year: 2023,
            venue: 'Nature',
            shortVenue: 'Nature',
            publisher: 'Nature',
            publicationType: 'Journal',
            indexTier: 'Q1',
            listName: 'Core',
            issnOrIsbn: '1111',
            mendeleyFolder: 'Clinical',
            citedCount: 200,
            lastSynced: 'Now',
            citedSnippets: [],
            bibtex: '@article{singhal2023, title={Clinical}}',
          },
        ],
        citationLists: ['Core'],
        activeDocId: 'scoped-doc',
        settings: { defaultStyle: 'IEEE', mendeleyConnected: false },
      }),
    );

    render(
      <MemoryRouter initialEntries={['/editor/scoped-doc/citations']}>
        <FolioStoreProvider>
          <Routes>
            <Route path={ROUTES.citationTable} element={<CitationTablePage />} />
          </Routes>
        </FolioStoreProvider>
      </MemoryRouter>,
    );

    expect(screen.getAllByText('Large Language Models Encode Clinical Knowledge').length).toBeGreaterThan(0);
    expect(screen.queryByText('Retrieval-Augmented Generation')).not.toBeInTheDocument();
    window.localStorage.clear();
  });
});
