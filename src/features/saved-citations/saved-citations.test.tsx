import { fireEvent, render, screen } from '@testing-library/react';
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

  it('edits citation metadata including listName via EditCitationModal', async () => {
    window.localStorage.clear();
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole('button', { name: 'Edit Attention Is All You Need' }));
    expect(screen.getByRole('dialog', { name: 'Edit citation' })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Citation title'), {
      target: { value: 'Attention Is All You Need (Revised)' },
    });
    fireEvent.change(screen.getByLabelText('Citation authors'), {
      target: { value: 'Vaswani, A., Shazeer, N., Parmar, N.' },
    });
    fireEvent.change(screen.getByLabelText('Citation year'), {
      target: { value: '2018' },
    });
    fireEvent.change(screen.getByLabelText('Citation venue'), {
      target: { value: 'NeurIPS Proceedings' },
    });
    fireEvent.change(screen.getByLabelText('Citation ISSN or DOI'), {
      target: { value: '10.5555/3295222.3295349' },
    });
    fireEvent.change(screen.getByLabelText('Citation list name'), {
      target: { value: 'Transformers' },
    });

    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(screen.queryByRole('dialog', { name: 'Edit citation' })).not.toBeInTheDocument();
    expect(screen.getByText('Attention Is All You Need (Revised)')).toBeInTheDocument();
    expect(screen.getByText('Vaswani, A., Shazeer, N., Parmar, N. · 2018')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Transformers' }));
    expect(screen.getByText('Attention Is All You Need (Revised)')).toBeInTheDocument();
  });

  it('adds, edits, and deletes citedSnippets with section label and page', async () => {
    window.localStorage.clear();
    const user = userEvent.setup();
    renderPage();

    await user.click(
      screen.getByRole('button', { name: 'Edit Hybrid Retrieval for Emergency Triage Protocols' }),
    );
    expect(screen.getByText('Cited snippets (0)')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Snippet section label'), {
      target: { value: 'Sec 3.1 · Triage' },
    });
    fireEvent.change(screen.getByLabelText('Snippet page'), {
      target: { value: '12' },
    });
    fireEvent.change(screen.getByLabelText('Snippet quote'), {
      target: { value: 'Hybrid dense-sparse retrieval lowers triage miss rate.' },
    });
    await user.click(screen.getByRole('button', { name: 'Add snippet' }));

    expect(screen.getByText('Cited snippets (1)')).toBeInTheDocument();
    expect(screen.getByText('Sec 3.1 · Triage')).toBeInTheDocument();
    expect(screen.getByText('p. 12')).toBeInTheDocument();
    expect(
      screen.getByText('Hybrid dense-sparse retrieval lowers triage miss rate.'),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Edit snippet Sec 3.1 · Triage' }));
    fireEvent.change(screen.getByLabelText('Snippet page'), {
      target: { value: '14-15' },
    });
    fireEvent.change(screen.getByLabelText('Snippet quote'), {
      target: { value: 'Hybrid retrieval improves emergency triage recall by 18%.' },
    });
    await user.click(screen.getByRole('button', { name: 'Save snippet' }));

    expect(screen.getByText('p. 14-15')).toBeInTheDocument();
    expect(
      screen.getByText('Hybrid retrieval improves emergency triage recall by 18%.'),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Delete snippet Sec 3.1 · Triage' }));
    expect(screen.getByText('Cited snippets (0)')).toBeInTheDocument();
    expect(
      screen.queryByText('Hybrid retrieval improves emergency triage recall by 18%.'),
    ).not.toBeInTheDocument();
  });

  it('deletes a citation from EditCitationModal', async () => {
    window.localStorage.clear();
    const user = userEvent.setup();
    renderPage();

    expect(screen.getByText('Language Models are Few-Shot Learners')).toBeInTheDocument();
    await user.click(
      screen.getByRole('button', { name: 'Edit Language Models are Few-Shot Learners' }),
    );
    await user.click(screen.getByRole('button', { name: 'Delete citation' }));

    expect(screen.queryByRole('dialog', { name: 'Edit citation' })).not.toBeInTheDocument();
    expect(screen.queryByText('Language Models are Few-Shot Learners')).not.toBeInTheDocument();
  });
});
