import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi } from 'vitest';
import { FolioStoreProvider, ROUTES } from '../../platform';
import { WorkspaceFilesPage } from './index';

function renderPage() {
  return render(
    <MemoryRouter>
      <FolioStoreProvider>
        <WorkspaceFilesPage />
      </FolioStoreProvider>
    </MemoryRouter>,
  );
}

describe('WorkspaceFilesPage', () => {
  it('renders greeting, AI prompt card, and recent files', () => {
    renderPage();
    expect(screen.getByRole('heading', { name: 'Good morning, Dr. Vance' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'What are we working on today?' })).toBeInTheDocument();
    expect(screen.getByText('Retrieval-Augmented Reasoning in Clinical Triage.docx')).toBeInTheDocument();
  });

  it('filters recent files and shows empty state when no match', async () => {
    const user = userEvent.setup();
    renderPage();

    const search = screen.getByLabelText('Filter files');
    await user.type(search, 'nonexistent-paper');
    expect(screen.getByText('No matching manuscripts')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Clear filter' }));
    expect(screen.getByText('Retrieval-Augmented Reasoning in Clinical Triage.docx')).toBeInTheDocument();
  });

  it('validates empty AI prompt and renders dismissible synthesis card', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole('button', { name: 'Ask' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a question');

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          answer: 'Clinical RAG synthesis completed.',
          citedPaperIds: ['lewis-2020'],
          model: 'gemini-2.5-flash',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    await user.click(screen.getByRole('button', { name: '@ Paper' }));
    await user.type(screen.getByLabelText('Ask Riviw AI'), 'Compare RAG baselines');
    await user.click(screen.getByRole('button', { name: 'Ask' }));

    expect(await screen.findByRole('region', { name: 'AI synthesis' })).toBeInTheDocument();
    expect(screen.getByText('Clinical RAG synthesis completed.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Dismiss synthesis' }));
    expect(screen.queryByRole('region', { name: 'AI synthesis' })).not.toBeInTheDocument();
    fetchSpy.mockRestore();
  });

  it('opens New manuscript modal and creates a document', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole('button', { name: 'New document' }));
    expect(screen.getByRole('dialog', { name: 'New manuscript' })).toBeInTheDocument();

    await user.type(screen.getByPlaceholderText('e.g. Clinical Triage Study.docx'), 'My New Draft.docx');
    await user.click(screen.getByRole('button', { name: 'Create & open' }));

    expect(screen.queryByRole('dialog', { name: 'New manuscript' })).not.toBeInTheDocument();
  });

  it('opens @Paper mention popover and inserts selected paper', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole('button', { name: '@ Paper' }));
    expect(screen.getByRole('listbox', { name: 'Paper mentions' })).toBeInTheDocument();

    await user.click(
      screen.getByRole('option', {
        name: /Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks/i,
      }),
    );
    expect(screen.queryByRole('listbox', { name: 'Paper mentions' })).not.toBeInTheDocument();
    expect(screen.getByLabelText('Ask Riviw AI')).toHaveValue('@Lewis et al. (2020) ');
  });

  it('navigates from Citation table button to the universal citation table route', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={[ROUTES.workspace]}>
        <FolioStoreProvider>
          <Routes>
            <Route path={ROUTES.workspace} element={<WorkspaceFilesPage />} />
            <Route path={ROUTES.citationsTable} element={<div>Universal table route</div>} />
            <Route path={ROUTES.citationTable} element={<div>Document table route</div>} />
          </Routes>
        </FolioStoreProvider>
      </MemoryRouter>,
    );

    await user.click(screen.getByRole('button', { name: 'Citation table' }));
    expect(screen.getByText('Universal table route')).toBeInTheDocument();
  });
});
