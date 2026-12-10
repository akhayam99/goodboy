// @vitest-environment happy-dom

import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { SelectionMarquee } from './SelectionMarquee';

describe('SelectionMarquee', () => {
  afterEach(cleanup);

  it('lets the rows under the drag show through', () => {
    const { container } = render(
      <SelectionMarquee rect={{ left: 0, top: 0, width: 40, height: 20 }} />,
    );

    expect(container.querySelector('[data-selection-marquee]')?.className).toContain('opacity-60');
  });

  it('draws nothing without a rectangle', () => {
    const { container } = render(<SelectionMarquee rect={null} />);

    expect(container.querySelector('[data-selection-marquee]')).toBeNull();
  });
});
