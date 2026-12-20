import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useFolioStore, type FolioStoreValue } from './context';
import { FolioStoreProvider } from './index';

function StoreHarness({ onReady }: { onReady: (store: FolioStoreValue) => void }) {
  const store = useFolioStore();
  onReady(store);
  return <div data-testid="citation-count">{String(store.citations.length)}</div>;
}

function renderStore() {
  let latestStore: FolioStoreValue | null = null;
  const view = render(
    <FolioStoreProvider>
      <StoreHarness
        onReady={(store) => {
          latestStore = store;
        }}
      />
    </FolioStoreProvider>,
  );
  const getStore = (): FolioStoreValue => {
    if (!latestStore) {
      throw new Error('Store not initialized');
    }
    return latestStore;
  };
  return { ...view, getStore };
}

beforeEach(() => {
  window.localStorage.clear();
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(
    new Response(JSON.stringify({ state: null, updatedAt: null }), { status: 200 }),
  );
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('FolioStoreProvider citation CRUD', () => {
  it('updates citation metadata, syncs BibTeX preserving key, and appends new listName', () => {
    const { getStore } = renderStore();

    act(() => {
      getStore().updateCitation('lewis-2020', {
        title: 'Updated RAG Title',
        venue: 'Transactions of Biomedical AI Research',
        year: 2021,
        issnOrIsbn: '10.1145/3600000.1',
        listName: 'Methodological Benchmarks',
      });
    });

    const updated = getStore().citations.find((c) => c.id === 'lewis-2020');
    expect(updated?.title).toBe('Updated RAG Title');
    expect(updated?.year).toBe(2021);
    expect(updated?.shortVenue).toBe('Transactions of Biomedic');
    expect(updated?.bibtex).toContain('@inproceedings{lewis2020rag,');
    expect(updated?.bibtex).toContain('title={Updated RAG Title}');
    expect(updated?.bibtex).toContain('year={2021}');
    expect(updated?.bibtex).toContain('doi={10.1145/3600000.1}');
    expect(getStore().citationLists).toContain('Methodological Benchmarks');
    expect(getStore().groups.find((g) => g.name === 'Methodological Benchmarks')?.paperIds).toContain('lewis-2020');
  });

  it('preserves explicit bibtex patch when provided', () => {
    const { getStore } = renderStore();

    act(() => {
      getStore().updateCitation('lewis-2020', {
        title: 'Custom BibTeX Title',
        bibtex: '@article{customKey, title={Manual Entry}}',
      });
    });

    const updated = getStore().citations.find((c) => c.id === 'lewis-2020');
    expect(updated?.bibtex).toBe('@article{customKey, title={Manual Entry}}');
  });

  it('deletes a citation by id', () => {
    const { getStore } = renderStore();
    const initialCount = getStore().citations.length;

    act(() => {
      getStore().deleteCitation('patel-2024');
    });

    expect(getStore().citations).toHaveLength(initialCount - 1);
    expect(getStore().citations.find((c) => c.id === 'patel-2024')).toBeUndefined();
    expect(screen.getByTestId('citation-count')).toHaveTextContent(String(initialCount - 1));
  });

  it('upserts cited snippets (append, blank id generation, and in-place update with page) and removes snippets', () => {
    const { getStore } = renderStore();

    act(() => {
      getStore().upsertCitedSnippet('patel-2024', {
        id: 'snip-patel-1',
        sectionLabel: 'Sec 3 · Methods',
        page: '14',
        quote: 'Hybrid retrieval improves recall in acute triage.',
      });
    });

    let patel = getStore().citations.find((c) => c.id === 'patel-2024');
    expect(patel?.citedSnippets).toHaveLength(1);
    expect(patel?.citedSnippets[0]?.page).toBe('14');

    act(() => {
      getStore().upsertCitedSnippet('patel-2024', {
        id: 'snip-patel-1',
        sectionLabel: 'Sec 3.1 · Hybrid Methods',
        page: '15',
        quote: 'Hybrid sparse-dense retrieval improves clinical recall.',
      });
    });

    patel = getStore().citations.find((c) => c.id === 'patel-2024');
    expect(patel?.citedSnippets).toHaveLength(1);
    expect(patel?.citedSnippets[0]?.sectionLabel).toBe('Sec 3.1 · Hybrid Methods');
    expect(patel?.citedSnippets[0]?.page).toBe('15');

    act(() => {
      getStore().upsertCitedSnippet('patel-2024', {
        id: '   ',
        sectionLabel: 'Sec 4 · Results',
        quote: 'Second excerpt.',
      });
    });

    patel = getStore().citations.find((c) => c.id === 'patel-2024');
    expect(patel?.citedSnippets).toHaveLength(2);
    const secondId = patel?.citedSnippets[1]?.id ?? '';
    expect(secondId.startsWith('snip-')).toBe(true);

    act(() => {
      getStore().removeCitedSnippet('patel-2024', 'snip-patel-1');
    });

    patel = getStore().citations.find((c) => c.id === 'patel-2024');
    expect(patel?.citedSnippets).toHaveLength(1);
    expect(patel?.citedSnippets[0]?.id).toBe(secondId);
  });

  it('persists citation mutations to localStorage across remounts', () => {
    const firstMount = renderStore();

    act(() => {
      firstMount.getStore().updateCitation('vaswani-2017', {
        title: 'Attention Is All You Need (Revised)',
        listName: 'Persisted List',
      });
      firstMount.getStore().upsertCitedSnippet('vaswani-2017', {
        id: 'snip-vaswani-new',
        sectionLabel: 'Sec 2 · Architecture',
        page: '3',
        quote: 'Multi-head attention allows joint attending.',
      });
      firstMount.getStore().deleteCitation('brown-2020');
    });

    const raw = window.localStorage.getItem('folio:v1:state');
    expect(raw).toBeTruthy();
    firstMount.unmount();

    const secondMount = renderStore();
    const vaswani = secondMount.getStore().citations.find((c) => c.id === 'vaswani-2017');
    expect(vaswani?.title).toBe('Attention Is All You Need (Revised)');
    expect(vaswani?.citedSnippets.some((s) => s.id === 'snip-vaswani-new' && s.page === '3')).toBe(true);
    expect(secondMount.getStore().citationLists).toContain('Persisted List');
    expect(secondMount.getStore().citations.find((c) => c.id === 'brown-2020')).toBeUndefined();
  });
});
