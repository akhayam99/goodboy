// @vitest-environment happy-dom

import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { U34_T33_SCENES } from './t33';

afterEach(cleanup);

describe('the u34 skeleton scenes', () => {
  it('names no section before the session is read', () => {
    const Scene = U34_T33_SCENES['u34-t33-overview-loading'];
    const { container } = render(<Scene />);

    expect(container.querySelectorAll('[data-skeleton-section]').length).toBeGreaterThan(0);
    expect(screen.queryAllByRole('heading')).toHaveLength(0);
    expect(screen.queryAllByRole('region')).toHaveLength(0);
  });

  it('draws plain rows and no filled block, since nothing is known to wait', () => {
    const Scene = U34_T33_SCENES['u34-t33-overview-loading'];
    const { container } = render(<Scene />);

    expect(container.querySelectorAll('[data-skeleton-row]').length).toBeGreaterThan(0);
    expect(
      container.querySelector('[data-central-column-skeleton] :is(.bg-subtle, .bg-nested)'),
    ).toBeNull();
  });

  it('draws the column skeleton as one status with card-height blocks', () => {
    const Scene = U34_T33_SCENES['u34-t34-column-loading'];
    render(<Scene />);

    screen.getByRole('status', { name: 'Loading sessions' });
    const level = screen.getByRole('status', { name: 'Loading session' });
    expect(
      [...level.querySelectorAll('[data-level-card]')].map((card) =>
        card.getAttribute('data-level-card'),
      ),
    ).toEqual(['Projects', 'Linked']);
  });
});
