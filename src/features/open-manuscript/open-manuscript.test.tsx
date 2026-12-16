import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { FolioStoreProvider } from '../../platform';
import { OpenManuscriptPage } from './index';

function renderPage() {
  return render(
    <MemoryRouter>
      <FolioStoreProvider>
        <OpenManuscriptPage />
      </FolioStoreProvider>
    </MemoryRouter>,
  );
}

describe('OpenManuscriptPage', () => {
  it('renders dropzone and quick-start templates', () => {
    renderPage();
    expect(screen.getByRole('heading', { name: 'Open a manuscript' })).toBeInTheDocument();
    expect(screen.getByText('IEEE Two-Column Paper')).toBeInTheDocument();
    expect(screen.getByText('Clinical Study Manuscript')).toBeInTheDocument();
    expect(screen.getByText('Mendeley Cloud Drafts')).toBeInTheDocument();
  });

  it('shows error state when an unsupported file is uploaded', async () => {
    const user = userEvent.setup({ applyAccept: false });
    renderPage();

    const input = screen.getByLabelText('Upload manuscript file');
    const badFile = new File(['hello'], 'notes.pdf', { type: 'application/pdf' });
    await user.upload(input, badFile);

    expect(screen.getByRole('alert')).toHaveTextContent('Unsupported file "notes.pdf"');
  });

  it('opens Blank document modal and creates a document', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole('button', { name: 'Blank document' }));
    expect(screen.getByRole('dialog', { name: 'Blank document' })).toBeInTheDocument();

    await user.type(screen.getByPlaceholderText('e.g. Untitled Manuscript.docx'), 'Draft.typ');
    await user.click(screen.getByRole('button', { name: 'Create' }));

    expect(screen.queryByRole('dialog', { name: 'Blank document' })).not.toBeInTheDocument();
  });
});
