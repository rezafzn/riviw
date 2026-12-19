import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { FolioStoreProvider, useFolioStore } from '../store';
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  LoadingState,
  MetricCard,
  Modal,
  PillToggle,
  WorkspaceSidebar,
} from './index';

function StoreHarness() {
  const { files, folders, citations, citationLists, createDocument, createFolder, createCitationList, assignCitationList } =
    useFolioStore();
  return (
    <div>
      <span data-testid="file-count">{files.length}</span>
      <span data-testid="folder-count">{folders.length}</span>
      <span data-testid="list-count">{citationLists.length}</span>
      <span data-testid="first-citation-list">{citations[0]?.listName}</span>
      <button
        type="button"
        onClick={() => {
          createDocument({ title: 'Draft.typ', folder: 'Clinical RAG', style: 'IEEE' });
        }}
      >
        add-doc
      </button>
      <button
        type="button"
        onClick={() => {
          createFolder({ name: 'Systematic Reviews', description: 'SR' });
        }}
      >
        add-folder
      </button>
      <button
        type="button"
        onClick={() => {
          createCitationList('Methods');
        }}
      >
        add-list
      </button>
      <button
        type="button"
        onClick={() => {
          if (citations[0]) {
            assignCitationList(citations[0].id, 'Triage Benchmarks');
          }
        }}
      >
        reassign
      </button>
    </div>
  );
}

describe('platform ui and store', () => {
  it('renders shared UI primitives and states', async () => {
    const user = userEvent.setup();
    const onToggle = vi.fn();
    const onClose = vi.fn();

    render(
      <MemoryRouter>
        <FolioStoreProvider>
          <WorkspaceSidebar />
          <Button variant="primary">Create</Button>
          <Badge variant="mint">Q1</Badge>
          <MetricCard label="Total References" value={18} />
          <PillToggle
            ariaLabel="View mode"
            value="doc"
            onChange={onToggle}
            options={[
              { value: 'doc', label: 'Document' },
              { value: 'typst', label: 'Typst' },
            ]}
          />
          <EmptyState title="Empty" description="Nothing here" />
          <LoadingState label="Syncing..." />
          <ErrorState title="Failed" description="Retry later" />
          <Modal open title="New Item" onClose={onClose}>
            <span>Body</span>
          </Modal>
        </FolioStoreProvider>
      </MemoryRouter>,
    );

    expect(screen.getByText('Folio')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Create' })).toBeInTheDocument();
    expect(screen.getByText('Q1')).toBeInTheDocument();
    expect(screen.getByText('18')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Syncing...');
    expect(screen.getByRole('alert')).toHaveTextContent('Failed');
    expect(screen.getByRole('dialog', { name: 'New Item' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Typst' }));
    expect(onToggle).toHaveBeenCalledWith('typst');

    await user.click(screen.getByRole('button', { name: 'Close dialog' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('mutates store state for documents, folders, and citation lists', async () => {
    window.localStorage.clear();
    const user = userEvent.setup();
    render(
      <FolioStoreProvider>
        <StoreHarness />
      </FolioStoreProvider>,
    );

    expect(screen.getByTestId('file-count')).toHaveTextContent('6');
    await user.click(screen.getByRole('button', { name: 'add-doc' }));
    expect(screen.getByTestId('file-count')).toHaveTextContent('7');

    expect(screen.getByTestId('folder-count')).toHaveTextContent('4');
    await user.click(screen.getByRole('button', { name: 'add-folder' }));
    expect(screen.getByTestId('folder-count')).toHaveTextContent('5');

    expect(screen.getByTestId('list-count')).toHaveTextContent('3');
    await user.click(screen.getByRole('button', { name: 'add-list' }));
    expect(screen.getByTestId('list-count')).toHaveTextContent('4');

    await user.click(screen.getByRole('button', { name: 'reassign' }));
    expect(screen.getByTestId('first-citation-list')).toHaveTextContent('Triage Benchmarks');
    expect(window.localStorage.getItem('folio:v1:state')).toContain('Triage Benchmarks');
  });

  it('opens Workspace settings modal and updates default style', async () => {
    window.localStorage.clear();
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <FolioStoreProvider>
          <WorkspaceSidebar />
        </FolioStoreProvider>
      </MemoryRouter>,
    );

    await user.click(screen.getByRole('button', { name: 'Settings' }));
    expect(screen.getByRole('dialog', { name: 'Workspace settings' })).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Default citation style'), 'IEEE');
    expect(window.localStorage.getItem('folio:v1:state')).toContain('"defaultStyle":"IEEE"');

    await user.click(screen.getByRole('button', { name: 'Done' }));
    expect(screen.queryByRole('dialog', { name: 'Workspace settings' })).not.toBeInTheDocument();
  });
});
