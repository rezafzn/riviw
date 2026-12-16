import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { FolioStoreProvider, ROUTES, tokens } from '../../platform';
import { DocumentEditorPage } from './index';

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

    await user.type(screen.getByLabelText('Ask AI Assistant'), 'Check APA 7th formatting');
    await user.click(screen.getByRole('button', { name: 'Send' }));
    expect(screen.getByText('Check APA 7th formatting')).toBeInTheDocument();
  });
});
