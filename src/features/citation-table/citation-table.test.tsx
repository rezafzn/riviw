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

  it('filters citations by Batch Audit quality flags and displays snippet page in drawer', async () => {
    window.localStorage.setItem(
      'folio:v1:state',
      JSON.stringify({
        files: [
          {
            id: 'audit-doc',
            title: 'Audit Draft.typ',
            folder: 'Clinical RAG',
            style: 'IEEE',
            wordCount: 120,
            citationsCount: 2,
            updatedAt: 'Now',
            authors: 'Dr. Test',
            affiliation: 'Lab',
            abstract: 'Retrieval augmented generation improves clinical triage safety.',
            typstSource:
              '= Audit Draft\n\nRetrieval augmented generation improves clinical triage safety @lewis2020 and @withdoi2024.',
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
            issnOrIsbn: '1049-5258',
            mendeleyFolder: 'RAG',
            citedCount: 3,
            lastSynced: 'Now',
            citedSnippets: [
              {
                id: 'snip-1',
                sectionLabel: 'Sec 1',
                page: '7',
                quote: 'Retrieval augmented generation improves clinical triage safety across cohorts.',
              },
            ],
            bibtex: '@inproceedings{lewis2020, title={Retrieval-Augmented Generation}}',
          },
          {
            id: 'withdoi2024',
            title: 'Grounded Clinical Benchmarks',
            authors: 'Patel et al.',
            year: 2024,
            venue: 'JBI',
            shortVenue: 'JBI',
            publisher: 'Elsevier',
            publicationType: 'Journal',
            indexTier: 'Q1',
            listName: 'Core',
            issnOrIsbn: '10.1016/j.jbi.2024.104555',
            mendeleyFolder: 'RAG',
            citedCount: 1,
            lastSynced: 'Now',
            citedSnippets: [],
            bibtex: '@article{withdoi2024, title={Grounded Clinical Benchmarks}, doi={10.1016/j.jbi.2024.104555}}',
          },
          {
            id: 'unused2022',
            title: 'Unused Background Survey',
            authors: 'Chen et al.',
            year: 2022,
            venue: 'Lancet Digital Health',
            shortVenue: 'Lancet',
            publisher: 'Elsevier',
            publicationType: 'Journal',
            indexTier: 'Q1',
            listName: 'Core',
            issnOrIsbn: '10.1016/S2589-7500(22)00010-1',
            mendeleyFolder: 'RAG',
            citedCount: 0,
            lastSynced: 'Now',
            citedSnippets: [
              {
                id: 'snip-2',
                sectionLabel: 'Sec 2',
                quote: 'Completely unrelated surgical robotics calibration metrics.',
              },
            ],
            bibtex: '@article{unused2022, title={Unused Background Survey}}',
          },
        ],
        citationLists: ['Core'],
        activeDocId: 'audit-doc',
        settings: { defaultStyle: 'IEEE', mendeleyConnected: false },
      }),
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/editor/audit-doc/citations']}>
        <FolioStoreProvider>
          <Routes>
            <Route path={ROUTES.citationTable} element={<CitationTablePage />} />
          </Routes>
        </FolioStoreProvider>
      </MemoryRouter>,
    );

    expect(screen.getByText('p. 7')).toBeInTheDocument();
    expect(screen.queryByText('Unused Background Survey')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Batch Audit' }));
    expect(screen.getByText('Unused Background Survey')).toBeInTheDocument();

    const qualitySelect = screen.getByLabelText('Filter by quality flag');

    await user.selectOptions(qualitySelect, 'Missing DOI');
    expect(screen.getByText('Retrieval-Augmented Generation')).toBeInTheDocument();
    expect(screen.queryByText('Grounded Clinical Benchmarks')).not.toBeInTheDocument();

    await user.selectOptions(qualitySelect, 'Missing excerpt');
    expect(screen.getByText('Grounded Clinical Benchmarks')).toBeInTheDocument();
    expect(screen.queryByText('Retrieval-Augmented Generation')).not.toBeInTheDocument();

    await user.selectOptions(qualitySelect, 'High overlap');
    expect(screen.getByText('Retrieval-Augmented Generation')).toBeInTheDocument();
    expect(screen.queryByText('Unused Background Survey')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Batch Audit' }));
    await user.selectOptions(qualitySelect, 'Unused in manuscript');
    expect(screen.getByText('Unused Background Survey')).toBeInTheDocument();
    expect(screen.queryByText('Retrieval-Augmented Generation')).not.toBeInTheDocument();

    window.localStorage.clear();
  });

  it('verifies per-row and batch entailment and exports selected .bib', async () => {
    window.localStorage.clear();
    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={[ROUTES.citationsTable]}>
        <FolioStoreProvider>
          <Routes>
            <Route path={ROUTES.citationsTable} element={<CitationTablePage />} />
          </Routes>
        </FolioStoreProvider>
      </MemoryRouter>,
    );

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            reply: 'Claim is entailed by the excerpt.',
            verdict: 'supported',
            model: 'gemini-2.5-flash',
          }),
          {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          },
        ),
      ),
    );

    const noExcerptVerifyBtn = screen.getByRole('button', {
      name: 'Verify Hybrid Retrieval for Emergency Triage Protocols',
    });
    expect(noExcerptVerifyBtn).toBeDisabled();
    expect(screen.getAllByText('No excerpt').length).toBeGreaterThan(0);

    await user.click(
      screen.getByRole('button', {
        name: 'Verify Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks',
      }),
    );
    expect(await screen.findByText('supported')).toBeInTheDocument();
    const auditCallsAfterSingle = fetchSpy.mock.calls.filter(
      ([url]) => url === '/api/ai/audit-citation',
    );
    expect(auditCallsAfterSingle).toHaveLength(1);

    await user.click(
      screen.getByLabelText(
        'Select Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks',
      ),
    );
    await user.click(screen.getByLabelText('Select Large Language Models Encode Clinical Knowledge'));

    const capturedBlobs: Blob[] = [];
    const createDescriptor = Object.getOwnPropertyDescriptor(URL, 'createObjectURL');
    const revokeDescriptor = Object.getOwnPropertyDescriptor(URL, 'revokeObjectURL');
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      writable: true,
      value: vi.fn((blob: Blob | MediaSource) => {
        if (blob instanceof Blob) {
          capturedBlobs.push(blob);
        }
        return 'blob:test-selected';
      }),
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      writable: true,
      value: vi.fn(),
    });
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    await user.click(screen.getByRole('button', { name: 'Export selected .bib' }));
    expect(capturedBlobs).toHaveLength(1);
    const exportedText = await new Promise<string>((resolve, reject) => {
      const firstBlob = capturedBlobs[0];
      if (!firstBlob) {
        reject(new Error('Missing exported Blob.'));
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        resolve(typeof reader.result === 'string' ? reader.result : '');
      };
      reader.onerror = () => {
        reject(new Error('Failed to read exported Blob.'));
      };
      reader.readAsText(firstBlob);
    });
    expect(exportedText).toContain('lewis2020rag');
    expect(exportedText).toContain('singhal2023clinical');
    expect(exportedText).not.toContain('vaswani2017attention');

    if (createDescriptor) {
      Object.defineProperty(URL, 'createObjectURL', createDescriptor);
    } else {
      Reflect.deleteProperty(URL, 'createObjectURL');
    }
    if (revokeDescriptor) {
      Object.defineProperty(URL, 'revokeObjectURL', revokeDescriptor);
    } else {
      Reflect.deleteProperty(URL, 'revokeObjectURL');
    }
    clickSpy.mockRestore();

    fetchSpy.mockImplementation(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            reply: 'Partial support.',
            verdict: 'partial',
            model: 'gemini-2.5-flash',
          }),
          {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          },
        ),
      ),
    );

    await user.click(screen.getByRole('button', { name: 'Batch verify entailment' }));
    expect((await screen.findAllByText('partial')).length).toBeGreaterThanOrEqual(2);
    fetchSpy.mockRestore();
  });
});
