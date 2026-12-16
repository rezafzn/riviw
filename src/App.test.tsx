import { render, screen } from '@testing-library/react';
import { App } from './App';

describe('App', () => {
  it('renders the workspace heading', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: 'Good morning, Dr. Vance' })).toBeInTheDocument();
  });
});
