import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { FolioStoreProvider } from '../../platform';
import { SavedCitationsPage } from './index';

function renderPage() {
  return render(
    <MemoryRouter>
      <FolioStoreProvider>
        <SavedCitationsPage />
      </FolioStoreProvider>
    </MemoryRouter>,
  );
}

describe('SavedCitationsPage', () => {
  it('filters citations by list chip', async () => {
    const user = userEvent.setup();
    renderPage();

    expect(screen.getByText('Attention Is All You Need')).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: 'Clinical RAG Core' }));

    expect(
      screen.getByText('Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks'),
    ).toBeInTheDocument();
    expect(screen.queryByText('Attention Is All You Need')).not.toBeInTheDocument();
  });

  it('creates a new list, shows empty state when selected, and reassigns a paper', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole('button', { name: 'New list' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a list name');

    await user.type(screen.getByLabelText('New list name'), 'Methods');
    await user.click(screen.getByRole('button', { name: 'New list' }));

    await user.click(screen.getByRole('tab', { name: 'Methods' }));
    expect(screen.getByText('No papers in this list')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'View all saved' }));
    const select = screen.getByLabelText(
      'Saved list for Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks',
    );
    await user.selectOptions(select, 'Methods');

    await user.click(screen.getByRole('tab', { name: 'Methods' }));
    expect(
      screen.getByText('Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks'),
    ).toBeInTheDocument();
  });

  it('imports a .bib file and exports visible citations as .bib', async () => {
    window.localStorage.clear();
    const user = userEvent.setup();
    renderPage();

    const bibContent = `@article{doe2025audit, title={Grounded Clinical Auditing}, author={Doe, Jane}, journal={Lancet Digital Health}, year={2025}}`;
    const file = new File([bibContent], 'refs.bib', { type: 'text/plain' });
    const input = screen.getByLabelText('Import BibTeX or RIS file');
    await user.upload(input, file);

    expect(await screen.findByText('Grounded Clinical Auditing')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Imported 1 citation from refs.bib.');

    await user.click(screen.getByRole('button', { name: 'Export .bib' }));
    expect(screen.getByRole('status')).toHaveTextContent('Exported 7 citations to folio-citations.bib.');
  });
});
