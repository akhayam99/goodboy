// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { SelectableRow } from '../components/SelectableRow';

afterEach(cleanup);

describe('SelectableRow with a tooltip', () => {
  it('stays the direct child of its cell, so it takes the width and height of the cell', () => {
    const { container } = render(
      <SelectableRow selected={false} title="Open Harborline">
        Harborline
      </SelectableRow>,
    );

    expect(container.firstElementChild).toBe(screen.getByRole('button'));
  });

  it('spans the cell when it is disabled and the tooltip needs an anchor', () => {
    const { container } = render(
      <SelectableRow selected={false} isDisabled title="Read only here">
        Harborline
      </SelectableRow>,
    );

    expect(screen.getByRole('button').hasAttribute('disabled')).toBe(true);
    expect(container.firstElementChild?.className).toContain('w-full');
  });
});
