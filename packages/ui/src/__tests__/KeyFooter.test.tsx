// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { KeyFooter } from '../components/KeyFooter';

afterEach(cleanup);

describe('KeyFooter', () => {
  it('draws one cap and one word for each hint, in order', () => {
    render(
      <KeyFooter
        hints={[
          { keys: '↵', label: 'Open' },
          { keys: '⇥', label: 'Search' },
          { keys: 'esc', label: 'Close' },
        ]}
      />,
    );

    const items = screen.getAllByRole('listitem');
    expect(items.map((item) => item.textContent)).toEqual(['↵Open', '⇥Search', 'escClose']);
    items.forEach((item) => {
      expect(item.querySelector('kbd')?.getAttribute('data-look')).toBe('cap');
    });
  });

  it('shows the status at the end and nothing when there is none', () => {
    const { rerender } = render(<KeyFooter hints={[]} status="Indexing 40%" />);

    expect(screen.getByRole('status').textContent).toBe('Indexing 40%');

    rerender(<KeyFooter hints={[]} status={null} />);

    expect(screen.queryByRole('status')).toBeNull();
  });
});
