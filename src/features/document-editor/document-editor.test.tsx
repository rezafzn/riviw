import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi } from 'vitest';
import { FolioStoreProvider, ROUTES, tokens } from '../../platform';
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

  it('switches to Citations inspector tab, toggles passage, and applies paraphrase', async () => {
    const user = userEvent.setup();
    renderEditor();

    await user.click(screen.getByRole('tab', { name: /Citations \(/i }));
    expect(screen.getByRole('tabpanel', { name: 'Citations inspector' })).toBeInTheDocument();
    expect(screen.getByText('77% similarity (p. 2)')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Hide cited passage' }));
    expect(screen.getByRole('button', { name: 'View cited passage' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Apply paraphrase' }));
    expect(screen.getByText('12% match')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /All papers \(6\)/i }));
    expect(screen.getByText('Attention Is All You Need')).toBeInTheDocument();
  });

  it('syncs abstract edits to Typst source and verifies citation entailment', async () => {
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

    await user.click(screen.getByRole('button', { name: 'Export' }));
    expect(screen.getByRole('button', { name: 'BibTeX (.bib)' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Typst (.typ)' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Markdown (.md)' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'PDF' })).toBeInTheDocument();
  }, 15000);
});
