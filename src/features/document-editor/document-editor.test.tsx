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
    expect(screen.getByText('72% match')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Hide cited passage' }));
    expect(screen.getByRole('button', { name: 'View cited passage' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Apply paraphrase' }));
    expect(screen.getByText('12% match')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /All papers \(4\)/i }));
    expect(screen.getByText('Attention Is All You Need')).toBeInTheDocument();
  });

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
});
