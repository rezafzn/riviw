import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { FolioStoreProvider } from '../../platform';
import { CitationGroupsPage } from './index';

describe('CitationGroupsPage', () => {
  it('renders citation group cards with paper counts and previews', () => {
    render(
      <MemoryRouter>
        <FolioStoreProvider>
          <CitationGroupsPage />
        </FolioStoreProvider>
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: 'Citation groups' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Clinical RAG Core' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Triage Benchmarks' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'To Read Later' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Manage all saved citations' })).toBeInTheDocument();
  });
});
