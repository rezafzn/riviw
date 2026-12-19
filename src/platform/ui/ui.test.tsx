import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { FolioStoreProvider } from '../store';
import { useFolioStore } from '../store/context';
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  LoadingState,
  MetricCard,
  Modal,
  PillToggle,
  ResizeHandle,
  WorkspaceSidebar,
  usePersistedBoolean,
  usePersistedNumber,
} from './index';

function PersistedStateHarness() {
  const [count, setCount] = usePersistedNumber('folio:test:count', 200, 100, 300);
  const [flag, setFlag] = usePersistedBoolean('folio:test:flag', false);
  return (
    <div>
      <span data-testid="persisted-count">{count}</span>
      <span data-testid="persisted-flag">{String(flag)}</span>
      <button
        type="button"
        onClick={() => {
          setCount(999);
        }}
      >
        set-high
      </button>
      <button
        type="button"
        onClick={() => {
          setCount(10);
        }}
      >
        set-low
      </button>
      <button
        type="button"
        onClick={() => {
          setFlag((prev) => !prev);
        }}
      >
        toggle-flag
      </button>
    </div>
  );
}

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

    expect(screen.getByText('Riviw')).toBeInTheDocument();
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

  it('collapses, expands, and resizes WorkspaceSidebar and closes Modal on Escape', async () => {
    window.localStorage.clear();
    const user = userEvent.setup();
    const onClose = vi.fn();

    render(
      <MemoryRouter>
        <FolioStoreProvider>
          <WorkspaceSidebar />
          <Modal open title="Escape Test" onClose={onClose}>
            <span>Body</span>
          </Modal>
        </FolioStoreProvider>
      </MemoryRouter>,
    );

    const separator = screen.getByRole('separator', { name: 'Resize workspace sidebar' });
    separator.focus();
    await user.keyboard('{ArrowRight}');
    expect(window.localStorage.getItem('folio:ui:workspaceSidebarWidth')).toBe('256');

    await user.dblClick(separator);
    expect(window.localStorage.getItem('folio:ui:workspaceSidebarWidth')).toBe('240');

    await user.click(screen.getByRole('button', { name: 'Collapse sidebar' }));
    expect(screen.getByRole('button', { name: 'Expand sidebar' })).toBeInTheDocument();
    expect(screen.queryByRole('separator', { name: 'Resize workspace sidebar' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Expand sidebar' }));
    expect(screen.getByRole('button', { name: 'Collapse sidebar' })).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('saves and restores workspace state via server backup controls in settings', async () => {
    window.localStorage.clear();
    const user = userEvent.setup();
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation((input) => {
        const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
        if (url.includes('/api/health')) {
          return Promise.resolve(
            new Response(
              JSON.stringify({
                ok: true,
                geminiConfigured: true,
                geminiModel: 'gemini-2.5-flash',
                ollamaConfigured: false,
                ollamaModel: 'llama3.2',
                aiProvider: 'gemini',
                mendeleyConfigured: false,
                workspacePersistence: true,
              }),
              { status: 200, headers: { 'Content-Type': 'application/json' } },
            ),
          );
        }
        return Promise.resolve(
          new Response(JSON.stringify({ state: null, updatedAt: '2026-12-19T12:00:00.000Z', ok: true, resetAt: '2026-12-19T12:10:00.000Z' }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }),
        );
      });

    render(
      <MemoryRouter>
        <FolioStoreProvider>
          <WorkspaceSidebar />
        </FolioStoreProvider>
      </MemoryRouter>,
    );

    await user.click(screen.getByRole('button', { name: 'Settings' }));
    expect(await screen.findByText('Integration status')).toBeInTheDocument();
    expect(await screen.findByText('gemini')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save to server' }));
    expect(await screen.findByText('Last synced: 2026-12-19T12:00:00.000Z')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Synced');

    await user.click(screen.getByRole('button', { name: 'Restore from server' }));
    await user.click(screen.getByRole('button', { name: 'Reset server backup' }));
    expect(await screen.findByText('Not synced')).toBeInTheDocument();
    expect(fetchSpy).toHaveBeenCalledWith('/api/health', expect.objectContaining({ method: 'GET' }));
    fetchSpy.mockRestore();
  });

  it('auto-hydrates remote workspace state, auto-saves changes, and supports starting a blank workspace', async () => {
    window.localStorage.clear();
    const user = userEvent.setup();
    const remoteState = {
      files: [
        {
          id: 'remote-doc-1',
          title: 'Remote Paper.typ',
          folder: 'Remote',
          style: 'IEEE',
          wordCount: 100,
          citationsCount: 0,
          updatedAt: 'Today',
          authors: 'Dr. Remote',
          affiliation: 'Lab',
          abstract: 'Remote abstract.',
          typstSource: '= Remote Paper',
        },
      ],
      folders: [],
      citations: [],
      citationLists: [],
      activeDocId: 'remote-doc-1',
      settings: {
        defaultStyle: 'IEEE',
        mendeleyConnected: false,
      },
    };
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation((input, init) => {
        const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
        if (url.includes('/api/health')) {
          return Promise.resolve(
            new Response(
              JSON.stringify({
                ok: true,
                geminiConfigured: false,
                geminiModel: 'gemini-2.5-flash',
                ollamaConfigured: true,
                ollamaModel: 'llama3.2',
                aiProvider: 'ollama',
                mendeleyConfigured: false,
                workspacePersistence: true,
              }),
              { status: 200, headers: { 'Content-Type': 'application/json' } },
            ),
          );
        }
        if (init?.method === 'PUT') {
          return Promise.resolve(
            new Response(JSON.stringify({ state: null, updatedAt: '2026-12-20T00:01:00.000Z' }), {
              status: 200,
              headers: { 'Content-Type': 'application/json' },
            }),
          );
        }
        return Promise.resolve(
          new Response(JSON.stringify({ state: remoteState, updatedAt: '2026-12-20T00:00:00.000Z' }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }),
        );
      });

    render(
      <MemoryRouter>
        <FolioStoreProvider>
          <WorkspaceSidebar />
          <StoreHarness />
        </FolioStoreProvider>
      </MemoryRouter>,
    );

    expect(await screen.findByTestId('file-count')).toHaveTextContent('1');
    await user.click(screen.getByRole('button', { name: 'Settings' }));
    await user.click(screen.getByRole('button', { name: 'Start blank workspace' }));
    expect(screen.getByTestId('file-count')).toHaveTextContent('0');
    expect(await screen.findByText('Last synced: 2026-12-20T00:01:00.000Z')).toBeInTheDocument();
    const putCalls = fetchSpy.mock.calls.filter((call) => call[1]?.method === 'PUT');
    expect(putCalls).toHaveLength(1);
    expect(putCalls[0]?.[0]).toBe('/api/workspace');
    fetchSpy.mockRestore();
  });

  it('clamps and persists values for ResizeHandle and usePersistedState hooks', async () => {
    window.localStorage.clear();
    window.localStorage.setItem('folio:test:count', 'not-a-number');
    const user = userEvent.setup();
    const onResize = vi.fn();

    render(
      <div>
        <PersistedStateHarness />
        <ResizeHandle
          ariaLabel="Test resize"
          value={200}
          min={100}
          max={300}
          defaultValue={220}
          onChange={onResize}
        />
      </div>,
    );

    expect(screen.getByTestId('persisted-count')).toHaveTextContent('200');
    await user.click(screen.getByRole('button', { name: 'set-high' }));
    expect(screen.getByTestId('persisted-count')).toHaveTextContent('300');
    expect(window.localStorage.getItem('folio:test:count')).toBe('300');

    await user.click(screen.getByRole('button', { name: 'set-low' }));
    expect(screen.getByTestId('persisted-count')).toHaveTextContent('100');

    expect(screen.getByTestId('persisted-flag')).toHaveTextContent('false');
    await user.click(screen.getByRole('button', { name: 'toggle-flag' }));
    expect(screen.getByTestId('persisted-flag')).toHaveTextContent('true');
    expect(window.localStorage.getItem('folio:test:flag')).toBe('true');

    const handle = screen.getByRole('separator', { name: 'Test resize' });
    handle.focus();
    await user.keyboard('{Home}');
    expect(onResize).toHaveBeenLastCalledWith(100);
    await user.keyboard('{End}');
    expect(onResize).toHaveBeenLastCalledWith(300);
    await user.keyboard('{Enter}');
    expect(onResize).toHaveBeenLastCalledWith(220);
    await user.keyboard('{ArrowLeft}');
    expect(onResize).toHaveBeenLastCalledWith(184);
  });
});
