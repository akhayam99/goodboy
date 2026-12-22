// @vitest-environment happy-dom

import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MOCK_SCENES } from '../../registry';
import { U34_T33_SCENES } from './t33';

afterEach(cleanup);

describe('the u34 skeleton scenes', () => {
  it('registers both scenes for the capture', () => {
    expect(MOCK_SCENES['u34-t33-overview-loading']).toBe(
      U34_T33_SCENES['u34-t33-overview-loading'],
    );
    expect(MOCK_SCENES['u34-t34-column-loading']).toBe(U34_T33_SCENES['u34-t34-column-loading']);
  });

  it('names no section before the session is read', () => {
    const Scene = U34_T33_SCENES['u34-t33-overview-loading'];
    const { container } = render(<Scene />);

    expect(container.querySelectorAll('[data-skeleton-block]')).toHaveLength(2);
    expect(screen.queryAllByRole('heading')).toHaveLength(0);
    expect(screen.queryAllByRole('region')).toHaveLength(0);
  });

  it('draws only a title bar and one meta line above the blocks, no pills or banners', () => {
    const Scene = U34_T33_SCENES['u34-t33-overview-loading'];
    const { container } = render(<Scene />);

    const stack = container.querySelector('[data-central-column-skeleton]')?.parentElement;
    expect(stack?.children).toHaveLength(2);
    expect(stack?.firstElementChild?.querySelectorAll('.bg-skeleton')).toHaveLength(2);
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
