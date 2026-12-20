import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi } from 'vitest';
import { FolioStoreProvider, ROUTES, computeTextOverlap, tokens } from '../../platform';
import { DocumentEditorPage } from './index';

vi.mock('./typstCompiler', () => ({
  compileTypstToSvg: vi.fn().mockResolvedValue('<svg data-testid="typst-preview-svg"></svg>'),
  compileTypstToPdf: vi.fn().mockResolvedValue(new Uint8Array([37, 80, 68, 70])),
}));

function renderEditor() {
  return render(
    <MemoryRouter initialEntries={['/editor/clinical-triage-rag']}>
      <FolioStoreProvider>
        <Routes>
          <Route path={ROUTES.editor} element={<DocumentEditorPage />} />
        </Routes>
      </FolioStoreProvider>
    </MemoryRouter>,
  );
}

describe('DocumentEditorPage', () => {
  it('renders sharp-cornered document sheet and switches between Document and Typst modes', async () => {
    const user = userEvent.setup();
    renderEditor();

    const sheet = screen.getByRole('article', { name: 'Document sheet' });
    expect(sheet).toHaveStyle({ borderRadius: tokens.radius.none });

    await user.click(screen.getByRole('button', { name: 'Typst' }));
    expect(screen.getByLabelText('Typst source editor')).toBeInTheDocument();
    expect(await screen.findByText('Compiled WASM')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Document' }));
    expect(screen.getByRole('article', { name: 'Document sheet' })).toBeInTheDocument();
  });

  it('applies AI suggested revision and validates empty AI chat prompt', async () => {
    const user = userEvent.setup();
    renderEditor();

    await user.click(screen.getByRole('tab', { name: 'AI Assistant' }));
    await user.click(screen.getByRole('button', { name: 'Apply to selection' }));
    expect(screen.getByRole('button', { name: 'Applied' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Send' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Enter an instruction');

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ reply: 'APA 7th formatting verified.' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    await user.type(screen.getByLabelText('Ask AI Assistant'), 'Check APA 7th formatting');
    await user.click(screen.getByRole('button', { name: 'Send' }));
    expect(screen.getByText('Check APA 7th formatting')).toBeInTheDocument();
    expect(await screen.findByText('APA 7th formatting verified.')).toBeInTheDocument();
    fetchSpy.mockRestore();
  }, 15000);

  it('switches to Citations inspector tab, computes dynamic overlap, generates diff paraphrase, applies and undoes', async () => {
    window.localStorage.clear();
    const user = userEvent.setup();
    renderEditor();

    await user.click(screen.getByRole('tab', { name: /Citations \(/i }));
    expect(screen.getByRole('tabpanel', { name: 'Citations inspector' })).toBeInTheDocument();

    const lewisClaim =
      'RAG models combine a pre-trained parametric seq2seq memory with a non-parametric dense vector index of Wikipedia, accessed through a neural retriever to condition every generated token.';
    const lewisQuote =
      'RAG models combine a pre-trained parametric memory with a non-parametric dense vector index of Wikipedia...';
    const initialOverlap = computeTextOverlap(lewisClaim, lewisQuote);
    expect(screen.getAllByText(`${String(initialOverlap.percentage)}% overlap`).length).toBeGreaterThan(0);

    await user.click(screen.getByRole('button', { name: 'Hide cited passage' }));
    expect(screen.getByRole('button', { name: 'View cited passage' })).toBeInTheDocument();

    const rewrite =
      'Dense external retrieval from Wikipedia supplements parametric sequence-to-sequence weights during token generation.';
    const afterOverlap = computeTextOverlap(rewrite, lewisQuote);

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            reply: 'Paraphrase generated.',
            suggestedRewrite: rewrite,
            preservedClaims: ['Dense retrieval augmentation'],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      ),
    );

    await user.selectOptions(screen.getByLabelText('Paraphrase style'), 'hedge');
    await user.click(screen.getByRole('button', { name: 'Generate paraphrase' }));

    expect(await screen.findByLabelText('Paraphrase diff preview')).toBeInTheDocument();
    expect(
      screen.getByText(
        `Overlap: ${String(initialOverlap.percentage)}% → ${String(afterOverlap.percentage)}%`,
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('Dense retrieval augmentation')).toBeInTheDocument();

    const lastCall = fetchSpy.mock.calls[fetchSpy.mock.calls.length - 1];
    const requestBody = typeof lastCall?.[1]?.body === 'string' ? lastCall[1].body : '{}';
    expect(JSON.parse(requestBody)).toMatchObject({
      mode: 'paraphrase',
      tone: 'hedge',
    });

    await user.click(screen.getByRole('button', { name: 'Apply paraphrase' }));
    expect(screen.getAllByText(`${String(afterOverlap.percentage)}% overlap`).length).toBeGreaterThan(0);
    expect(screen.getByLabelText<HTMLTextAreaElement>('Active claim text').value).toBe(rewrite);

    await user.click(screen.getByRole('button', { name: 'Typst' }));
    expect(screen.getByLabelText<HTMLTextAreaElement>('Typst source editor').value).toContain(rewrite);
    await user.click(screen.getByRole('button', { name: 'Document' }));

    await user.click(screen.getByRole('button', { name: 'Undo / Revert' }));
    expect(screen.getByLabelText<HTMLTextAreaElement>('Active claim text').value).toBe(lewisClaim);
    expect(screen.getAllByText(`${String(initialOverlap.percentage)}% overlap`).length).toBeGreaterThan(0);

    await user.click(screen.getByRole('button', { name: 'Typst' }));
    expect(screen.getByLabelText<HTMLTextAreaElement>('Typst source editor').value).not.toContain(rewrite);
    await user.click(screen.getByRole('button', { name: 'Document' }));

    await user.click(screen.getByRole('tab', { name: /All papers \(6\)/i }));
    expect(screen.getAllByText('Attention Is All You Need').length).toBeGreaterThan(0);
    fetchSpy.mockRestore();
  }, 15000);

  it('wires citation controls and style selector to live preview and document citations', async () => {
    window.localStorage.clear();
    const user = userEvent.setup();
    renderEditor();

    await user.click(screen.getByRole('tab', { name: /Citations \(/i }));
    const preview = screen.getByLabelText('Formatted citation preview');
    expect(within(preview).getByText('(Lewis et al., 2020)')).toBeInTheDocument();

    await user.click(screen.getByLabelText('Include page number in citation'));
    const pageInput = screen.getByLabelText('Citation page');
    await user.clear(pageInput);
    await user.type(pageInput, '12-15');
    expect(within(preview).getByText('(Lewis et al., 2020, pp. 12-15)')).toBeInTheDocument();

    await user.click(screen.getByLabelText('Suppress author name (narrative)'));
    expect(within(preview).getByText('(2020, pp. 12-15)')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Citation prefix'), 'see');
    await user.type(screen.getByLabelText('Citation suffix'), 'for details');
    expect(within(preview).getByText('(see 2020, pp. 12-15, for details)')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Citation style'), 'ieee');
    expect(within(preview).getByText('[see 1, pp. 12-15, for details]')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Citation style'), 'chicago17');
    expect(within(preview).getByText('(see 2020, 12-15, for details)')).toBeInTheDocument();
  }, 15000);

  it('computes real overlap and highlights matched spans for non-default citations', async () => {
    window.localStorage.clear();
    const user = userEvent.setup();
    renderEditor();

    await user.click(screen.getByRole('tab', { name: /Citations \(/i }));
    const inspector = screen.getByRole('tabpanel', { name: 'Citations inspector' });
    await user.click(within(inspector).getByRole('tab', { name: /All papers \(6\)/i }));
    await user.click(
      within(inspector).getByRole('button', { name: /Large Language Models Encode Clinical Knowledge/i }),
    );

    const singhalClaim =
      'Instruction-tuned medical models achieve expert-level accuracy on standardized licensing exams when paired with chain-of-thought prompting.';
    const singhalQuote =
      'Instruction-tuned medical models achieve expert-level accuracy on standardized licensing exams...';
    const expected = computeTextOverlap(singhalClaim, singhalQuote);

    expect(screen.getAllByText(`${String(expected.percentage)}% overlap`).length).toBeGreaterThan(0);
    const highlightedClaim = screen.getByLabelText('Highlighted claim overlap');
    expect(highlightedClaim.querySelectorAll('mark').length).toBeGreaterThan(0);
    const highlightedQuote = screen.getByLabelText('Cited passage quote');
    expect(highlightedQuote.querySelectorAll('mark').length).toBeGreaterThan(0);
  }, 15000);

  it('detects orphan keys and inserts uncited library keys in Citation Integrity Panel', async () => {
    window.localStorage.clear();
    const user = userEvent.setup();
    renderEditor();

    await user.click(screen.getByRole('button', { name: 'Typst' }));
    const typstEditor = screen.getByLabelText<HTMLTextAreaElement>('Typst source editor');
    await user.click(typstEditor);
    await user.paste('\n\n== Discussion\nBaseline claims @unknown2025.');

    await user.click(screen.getByRole('tab', { name: /Citations \(/i }));
    const integrityPanel = screen.getByLabelText('Citation integrity panel');
    expect(within(integrityPanel).getByText('1 orphan')).toBeInTheDocument();
    expect(within(integrityPanel).getByText('Orphan: @unknown2025')).toBeInTheDocument();
    expect(within(integrityPanel).getByText('Uncited library papers (6)')).toBeInTheDocument();

    await user.click(within(integrityPanel).getByRole('button', { name: 'Insert @lewis2020rag' }));
    expect(within(integrityPanel).getByText('Uncited library papers (5)')).toBeInTheDocument();
    expect(within(integrityPanel).getByText('@lewis2020rag')).toBeInTheDocument();
    expect(screen.getByLabelText<HTMLTextAreaElement>('Typst source editor').value).toContain('@lewis2020rag');
  }, 15000);

  it('syncs abstract edits to Typst source and verifies citation entailment', async () => {
    window.localStorage.clear();
    const user = userEvent.setup();
    renderEditor();

    const abstractInput = screen.getByLabelText('Document abstract');
    await user.clear(abstractInput);
    await user.type(abstractInput, 'Updated clinical abstract');

    await user.click(screen.getByRole('button', { name: 'Typst' }));
    const typstEditor = screen.getByLabelText<HTMLTextAreaElement>('Typst source editor');
    expect(typstEditor.value).toContain('Updated clinical abstract');

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({ reply: 'Claim is directly supported.', verdict: 'supported' }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      ),
    );
    await user.click(screen.getByRole('tab', { name: /Citations \(/i }));
    await user.click(screen.getByRole('button', { name: 'Verify entailment' }));
    expect(await screen.findByText('Entailment: supported')).toBeInTheDocument();
    expect(screen.getByText('Claim is directly supported.')).toBeInTheDocument();
    fetchSpy.mockRestore();
  }, 15000);

  it('switches across all five ribbon toolbar tabs and opens Insert citation modal', async () => {
    const user = userEvent.setup();
    renderEditor();

    await user.click(screen.getByRole('tab', { name: 'Insert' }));
    expect(screen.getByRole('button', { name: 'Equation' })).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Format' }));
    expect(screen.getByLabelText('Page dimensions')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Citations' }));
    expect(screen.getByRole('button', { name: 'Sync Mendeley' })).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Review' }));
    expect(screen.getByRole('button', { name: 'Similarity check' })).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Home' }));
    await user.click(screen.getByRole('button', { name: 'Cite paper' }));
    expect(screen.getByRole('dialog', { name: 'Insert citation from Mendeley library' })).toBeInTheDocument();
  });

  it('controls outline and right sidebar visibility, widths, focus mode, zoom, and tagged passage', async () => {
    window.localStorage.clear();
    const user = userEvent.setup();
    renderEditor();

    expect(screen.getByRole('complementary', { name: 'Document outline' })).toBeInTheDocument();
    expect(screen.getByRole('complementary', { name: 'AI Assistant sidebar' })).toBeInTheDocument();

    const outlineHandle = screen.getByRole('separator', { name: 'Resize outline sidebar' });
    outlineHandle.focus();
    await user.keyboard('{ArrowRight}');
    expect(outlineHandle).toHaveAttribute('aria-valuenow', '256');
    await user.dblClick(outlineHandle);
    expect(outlineHandle).toHaveAttribute('aria-valuenow', '240');

    const rightHandle = screen.getByRole('separator', { name: 'Resize right sidebar' });
    rightHandle.focus();
    await user.keyboard('{ArrowLeft}');
    expect(rightHandle).toHaveAttribute('aria-valuenow', '396');
    await user.dblClick(rightHandle);
    expect(rightHandle).toHaveAttribute('aria-valuenow', '380');

    await user.click(screen.getByRole('button', { name: 'Close outline' }));
    expect(screen.queryByRole('complementary', { name: 'Document outline' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Show outline sidebar' }));
    expect(screen.getByRole('complementary', { name: 'Document outline' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Close right sidebar' }));
    expect(screen.queryByRole('complementary', { name: 'AI Assistant sidebar' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Show right sidebar' }));
    expect(screen.getByRole('complementary', { name: 'AI Assistant sidebar' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Enter focus mode' }));
    expect(screen.queryByRole('complementary', { name: 'Document outline' })).not.toBeInTheDocument();
    expect(screen.queryByRole('complementary', { name: 'AI Assistant sidebar' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Exit focus mode' }));
    expect(screen.getByRole('complementary', { name: 'Document outline' })).toBeInTheDocument();
    expect(screen.getByRole('complementary', { name: 'AI Assistant sidebar' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Zoom in' }));
    expect(screen.getByRole('button', { name: 'Reset zoom to 100%' })).toHaveTextContent('110%');
    await user.click(screen.getByRole('button', { name: 'Reset zoom to 100%' }));
    expect(screen.getByRole('button', { name: 'Reset zoom to 100%' })).toHaveTextContent('100%');

    expect(screen.getByRole('tabpanel', { name: 'Citations inspector' })).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: 'AI Assistant' }));
    await user.click(screen.getByRole('button', { name: 'Clear tagged passage' }));
    expect(screen.getByText('No passage tagged')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Re-tag selection' }));
    expect(screen.queryByText('No passage tagged')).not.toBeInTheDocument();
  }, 15000);

  it('switches Typst layout between Split, Code, and Preview', async () => {
    window.localStorage.clear();
    const user = userEvent.setup();
    renderEditor();

    await user.click(screen.getByRole('button', { name: 'Typst' }));
    expect(screen.getByLabelText('Typst source editor')).toBeInTheDocument();
    expect(screen.getByLabelText('Typst compiled preview')).toBeInTheDocument();
    expect(screen.getByRole('separator', { name: 'Resize Typst split view' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Code' }));
    expect(screen.getByLabelText('Typst source editor')).toBeInTheDocument();
    expect(screen.queryByLabelText('Typst compiled preview')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Preview' }));
    expect(screen.queryByLabelText('Typst source editor')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Typst compiled preview')).toBeInTheDocument();
  });

  it('populates dynamic outline from Typst headings and syncs multi-section edits', async () => {
    window.localStorage.clear();
    const user = userEvent.setup();
    renderEditor();

    await user.click(screen.getByRole('button', { name: 'Typst' }));
    const typstEditor = screen.getByLabelText<HTMLTextAreaElement>('Typst source editor');
    await user.click(typstEditor);
    await user.type(typstEditor, '\n\n== Results\nInitial findings');

    expect(screen.getByRole('button', { name: 'Results' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Document' }));
    const resultsInput = screen.getByLabelText('Section: Results');
    await user.clear(resultsInput);
    await user.type(resultsInput, 'Revised findings');

    await user.click(screen.getByRole('button', { name: 'Typst' }));
    expect(screen.getByLabelText<HTMLTextAreaElement>('Typst source editor').value).toContain(
      'Revised findings',
    );
  }, 15000);

  it('adds and removes custom sections from the document outline', async () => {
    window.localStorage.clear();
    const user = userEvent.setup();
    renderEditor();

    await user.click(screen.getByRole('button', { name: 'Add section' }));
    await user.type(screen.getByLabelText('New section title'), 'Discussion');
    await user.click(screen.getByRole('button', { name: 'Add' }));

    expect(screen.getByRole('button', { name: 'Discussion' })).toBeInTheDocument();
    expect(screen.getByLabelText('Section: Discussion')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Remove section: Discussion' }));
    expect(screen.queryByLabelText('Section: Discussion')).not.toBeInTheDocument();
  }, 15000);

  it('syncs font and page format controls to Typst preamble and offers all export formats', async () => {
    window.localStorage.clear();
    const user = userEvent.setup();
    renderEditor();

    await user.selectOptions(screen.getByLabelText('Font family'), 'Georgia');
    await user.selectOptions(screen.getByLabelText('Font size'), '11 pt');
    await user.click(screen.getByRole('tab', { name: 'Format' }));
    await user.selectOptions(screen.getByLabelText('Page dimensions'), 'a4');
    await user.selectOptions(screen.getByLabelText('Page margins'), '0.5in');
    await user.selectOptions(screen.getByLabelText('Page columns'), '2');

    await user.click(screen.getByRole('button', { name: 'Typst' }));
    const source = screen.getByLabelText<HTMLTextAreaElement>('Typst source editor').value;
    expect(source).toContain('#set text(font: "Georgia", size: 11pt)');
    expect(source).toContain('#set page(paper: "a4", margin: 0.5in, columns: 2)');

    await user.click(screen.getByRole('tab', { name: 'File' }));
    await user.click(screen.getByRole('button', { name: 'Export' }));
    expect(screen.getByRole('button', { name: 'BibTeX (.bib)' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Typst (.typ)' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Markdown (.md)' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'PDF' })).toBeInTheDocument();
  }, 15000);

  it('defaults right sidebar to Citations tab and removes top-left workspace logo', () => {
    window.localStorage.clear();
    renderEditor();

    expect(screen.queryByRole('link', { name: 'Back to Riviw workspace' })).not.toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Citations \(/i })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel', { name: 'Citations inspector' })).toBeInTheDocument();
    const header = screen.getAllByRole('banner')[0];
    expect(header).toBeDefined();
    const firstInteractive = header?.querySelector('a, button');
    expect(firstInteractive).toHaveAttribute('aria-label', 'Hide outline sidebar');
  });

  it('opens a newly created document with a blank canvas and supports adding sections and citations', async () => {
    const newDoc = {
      id: 'fresh-draft-1001',
      title: 'Fresh Draft.docx',
      folder: 'Clinical RAG',
      style: 'APA 7th Edition',
      wordCount: 0,
      citationsCount: 0,
      updatedAt: 'Just now',
      authors: 'Dr. Elena Vance',
      affiliation: 'Department of Biomedical Informatics, Stanford University',
      abstract: '',
      typstSource: '= Fresh Draft\n\n',
    };
    window.localStorage.clear();
    window.localStorage.setItem(
      'folio:v1:state',
      JSON.stringify({
        files: [newDoc],
        folders: [],
        activeDocId: newDoc.id,
      }),
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={[`/editor/${newDoc.id}`]}>
        <FolioStoreProvider>
          <Routes>
            <Route path={ROUTES.editor} element={<DocumentEditorPage />} />
          </Routes>
        </FolioStoreProvider>
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: 'Fresh Draft' })).toBeInTheDocument();
    expect(screen.queryByText(/A Comparative Study/i)).not.toBeInTheDocument();
    expect(screen.queryByText('1. Introduction')).not.toBeInTheDocument();
    expect(screen.queryByText('2. Related Work')).not.toBeInTheDocument();
    expect(screen.queryByText('3. Methodology')).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'References' })).not.toBeInTheDocument();
    expect(screen.getByLabelText<HTMLTextAreaElement>('Document abstract').value).toBe('');

    const addSectionButton = screen.getAllByRole('button', { name: 'Add section' })[0];
    expect(addSectionButton).toBeDefined();
    if (!addSectionButton) return;
    await user.click(addSectionButton);
    await user.type(screen.getByLabelText('New section title'), '1. Background');
    await user.click(screen.getByRole('button', { name: 'Add' }));
    expect(screen.getByLabelText('Section: 1. Background')).toBeInTheDocument();

    const citeButton = screen.getAllByRole('button', { name: 'Cite paper' })[0];
    expect(citeButton).toBeDefined();
    if (!citeButton) return;
    await user.click(citeButton);
    const dialog = screen.getByRole('dialog', { name: 'Insert citation from Mendeley library' });
    const insertButton = within(dialog).getAllByRole('button', { name: 'Insert citation' })[0];
    expect(insertButton).toBeDefined();
    if (!insertButton) return;
    await user.click(insertButton);

    expect(screen.getByRole('heading', { name: 'References' })).toBeInTheDocument();
    expect(screen.getByText(/words · 1 citations/i)).toBeInTheDocument();
  }, 15000);

  it('migrates Export to the File tab beside Home and wires Save, Save as, and Rename', async () => {
    window.localStorage.clear();
    const user = userEvent.setup();
    renderEditor();

    const header = screen.getAllByRole('banner')[0];
    expect(header).toBeDefined();
    if (header) {
      expect(within(header).queryByRole('button', { name: 'Export' })).not.toBeInTheDocument();
    }

    const ribbon = screen.getByRole('tablist', { name: 'Editor ribbon' });
    const tabs = within(ribbon).getAllByRole('tab').map((tab) => tab.textContent);
    expect(tabs[0]).toBe('File');
    expect(tabs[1]).toBe('Home');

    await user.click(within(ribbon).getByRole('tab', { name: 'File' }));
    const filePanel = screen.getByRole('tabpanel', { name: 'File toolbar' });
    expect(within(filePanel).getByRole('button', { name: 'Save' })).toBeInTheDocument();
    expect(within(filePanel).getByRole('button', { name: 'Save as' })).toBeInTheDocument();
    expect(within(filePanel).getByRole('button', { name: 'Rename' })).toBeInTheDocument();
    expect(within(filePanel).getByRole('button', { name: 'Export' })).toBeInTheDocument();

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ ok: true, updatedAt: '2026-12-20T06:21:00.000Z' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    await user.click(within(filePanel).getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Saved to server')).toBeInTheDocument();
    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/workspace',
      expect.objectContaining({ method: 'PUT' }),
    );

    await user.click(within(filePanel).getByRole('button', { name: 'Rename' }));
    const renameDialog = screen.getByRole('dialog', { name: 'Rename manuscript' });
    const renameInput = within(renameDialog).getByLabelText('Manuscript title');
    await user.clear(renameInput);
    await user.type(renameInput, 'Renamed Triage Study.docx');
    await user.click(within(renameDialog).getByRole('button', { name: 'Save name' }));
    expect(screen.getByText('Renamed Triage Study.docx')).toBeInTheDocument();

    await user.click(within(filePanel).getByRole('button', { name: 'Save as' }));
    const saveAsDialog = screen.getByRole('dialog', { name: 'Save manuscript as' });
    const saveAsInput = within(saveAsDialog).getByLabelText('New document title');
    await user.clear(saveAsInput);
    await user.type(saveAsInput, 'Triage Study Copy.docx');
    await user.click(within(saveAsDialog).getByRole('button', { name: 'Save copy' }));
    expect(await screen.findByText('Triage Study Copy.docx')).toBeInTheDocument();
    fetchSpy.mockRestore();
  }, 15000);

  it('opens the New citation form from Insert citation and links inline citations to the right sidebar', async () => {
    const newDoc = {
      id: 'cite-form-doc-2002',
      title: 'Citation Form Test.docx',
      folder: 'Clinical RAG',
      style: 'APA 7th Edition',
      wordCount: 0,
      citationsCount: 0,
      updatedAt: 'Just now',
      authors: 'Dr. Elena Vance',
      affiliation: 'Stanford University',
      abstract: '',
      typstSource: '= Citation Form Test\n\n== 1. Introduction\nInitial draft text.',
    };
    window.localStorage.clear();
    window.localStorage.setItem(
      'folio:v1:state',
      JSON.stringify({
        files: [newDoc],
        folders: [],
        activeDocId: newDoc.id,
      }),
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={[`/editor/${newDoc.id}`]}>
        <FolioStoreProvider>
          <Routes>
            <Route path={ROUTES.editor} element={<DocumentEditorPage />} />
          </Routes>
        </FolioStoreProvider>
      </MemoryRouter>,
    );

    await user.click(screen.getByRole('tab', { name: 'Citations' }));
    await user.click(screen.getByRole('button', { name: 'Insert citation' }));
    const dialog = screen.getByRole('dialog', { name: 'Insert new citation' });
    expect(dialog).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Add & insert citation' }));
    expect(within(dialog).getByText('Title and authors are required.')).toBeInTheDocument();

    await user.type(within(dialog).getByLabelText('Citation title'), 'Clinical Evidence Verification');
    await user.type(within(dialog).getByLabelText('Citation authors'), 'Jane Doe, John Smith');
    await user.clear(within(dialog).getByLabelText('Citation year'));
    await user.type(within(dialog).getByLabelText('Citation year'), '2025');
    await user.type(within(dialog).getByLabelText('Citation venue'), 'Nature Digital Medicine');
    await user.type(within(dialog).getByLabelText('Citation excerpt'), 'Structured provenance cuts citation errors by 42%.');
    await user.type(within(dialog).getByLabelText('Citation excerpt page'), '14');
    await user.click(within(dialog).getByRole('button', { name: 'Add & insert citation' }));

    const inspector = screen.getByRole('tabpanel', { name: 'Citations inspector' });
    expect(within(inspector).getByRole('heading', { name: 'Clinical Evidence Verification' })).toBeInTheDocument();
    expect(within(inspector).getByText(/Structured provenance cuts citation errors by 42%/i)).toBeInTheDocument();

    const sectionChips = screen.getByLabelText('Citations in 1. Introduction');
    const insertedChip = within(sectionChips).getByRole('button', { name: /2025/i });
    expect(insertedChip).toBeInTheDocument();

    await user.click(within(inspector).getByRole('tab', { name: /All papers/i }));
    await user.click(within(inspector).getByRole('button', { name: /Attention Is All You Need/i }));
    expect(within(inspector).getByRole('heading', { name: 'Attention Is All You Need' })).toBeInTheDocument();

    await user.click(insertedChip);
    expect(within(inspector).getByRole('heading', { name: 'Clinical Evidence Verification' })).toBeInTheDocument();
  }, 30000);

  it('shows empty citations inspector on new doc and live-tracks typed @key citations', async () => {
    const newDoc = {
      id: 'live-cite-doc-3003',
      title: 'Live Citation Draft.docx',
      folder: 'Clinical RAG',
      style: 'APA 7th Edition',
      wordCount: 0,
      citationsCount: 0,
      updatedAt: 'Just now',
      authors: 'Dr. Elena Vance',
      affiliation: 'Stanford University',
      abstract: '',
      typstSource: '= Live Citation Draft\n\n== 1. Introduction\n',
    };
    window.localStorage.clear();
    window.localStorage.setItem(
      'folio:v1:state',
      JSON.stringify({
        files: [newDoc],
        folders: [],
        activeDocId: newDoc.id,
      }),
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={[`/editor/${newDoc.id}`]}>
        <FolioStoreProvider>
          <Routes>
            <Route path={ROUTES.editor} element={<DocumentEditorPage />} />
          </Routes>
        </FolioStoreProvider>
      </MemoryRouter>,
    );

    const inspector = screen.getByRole('tabpanel', { name: 'Citations inspector' });
    expect(within(inspector).getByText(/No citations in this document yet/i)).toBeInTheDocument();
    expect(
      within(inspector).queryByRole('heading', {
        name: 'Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks',
      }),
    ).not.toBeInTheDocument();

    const sectionInput = screen.getByLabelText('Section: 1. Introduction');
    await user.type(sectionInput, 'Transformers scale well @vaswani2017attention.');

    expect(within(inspector).queryByText(/No citations in this document yet/i)).not.toBeInTheDocument();
    expect(within(inspector).getByText('Cited in this document (1)')).toBeInTheDocument();
    expect(within(inspector).getByRole('heading', { name: 'Attention Is All You Need' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'References' })).toBeInTheDocument();
  }, 20000);
});
