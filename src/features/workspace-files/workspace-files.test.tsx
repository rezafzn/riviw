import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { FolioStoreProvider } from '../../platform';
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

    await user.click(screen.getByRole('button', { name: '@ Paper' }));
    await user.type(screen.getByLabelText('Ask Folio AI'), 'Compare RAG baselines');
    await user.click(screen.getByRole('button', { name: 'Ask' }));

    expect(screen.getByRole('region', { name: 'AI synthesis' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Dismiss synthesis' }));
    expect(screen.queryByRole('region', { name: 'AI synthesis' })).not.toBeInTheDocument();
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
});
