import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from './App';

describe('App', () => {
  it('renders workspace and navigates across all primary sidebar sections', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(screen.getByRole('heading', { name: 'Good morning, Dr. Vance' })).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: /Open/i }));
    expect(screen.getByRole('heading', { name: 'Open a manuscript' })).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: /Folders/i }));
    expect(screen.getByRole('heading', { name: 'Folders' })).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: /Saved citations/i }));
    expect(screen.getByRole('heading', { name: 'Saved citations' })).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: /Citation groups/i }));
    expect(screen.getByRole('heading', { name: 'Citation groups' })).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: /Files/i }));
    expect(screen.getByRole('heading', { name: 'Good morning, Dr. Vance' })).toBeInTheDocument();
  });
});
