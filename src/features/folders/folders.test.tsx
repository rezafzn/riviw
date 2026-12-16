import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { FolioStoreProvider } from '../../platform';
import { FoldersPage } from './index';

function renderPage() {
  return render(
    <MemoryRouter>
      <FolioStoreProvider>
        <FoldersPage />
      </FolioStoreProvider>
    </MemoryRouter>,
  );
}

describe('FoldersPage', () => {
  it('renders project folders and preview files', () => {
    renderPage();
    expect(screen.getByRole('heading', { name: 'Folders' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Clinical RAG' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Grant Proposals' })).toBeInTheDocument();
  });

  it('validates and creates a new folder via modal', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole('button', { name: 'New folder' }));
    await user.click(screen.getByRole('button', { name: 'Create folder' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Folder name is required.');

    await user.type(screen.getByPlaceholderText('e.g. Systematic Reviews'), 'Neurology');
    await user.click(screen.getByRole('button', { name: 'Create folder' }));

    expect(screen.getByRole('heading', { name: 'Neurology' })).toBeInTheDocument();
    expect(screen.getByText('No manuscripts in this folder yet.')).toBeInTheDocument();
  });
});
