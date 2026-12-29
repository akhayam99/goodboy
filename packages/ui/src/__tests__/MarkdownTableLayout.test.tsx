// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { Markdown } from '../components/Markdown';

const FRAME_WIDTH = 400;
const PX_PER_LETTER = 8;

type TableParams = {
  readonly cell: string;
};

const tableOf = ({ cell }: TableParams): string =>
  ['| Name | Note |', '| --- | --- |', `| Writer | ${cell} |`].join('\n');

const layoutOf = (container: HTMLElement): string | null =>
  container.querySelector('[data-block="table"]')?.getAttribute('data-layout') ?? null;

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe = () => undefined;
      unobserve = () => undefined;
      disconnect = () => undefined;
    },
  );
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(FRAME_WIDTH);
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (
    this: HTMLElement,
  ) {
    const isStacked = this.closest('[data-layout="stack"]') !== null;
    const needed = (this.textContent ?? '').length * PX_PER_LETTER;
    return isStacked ? FRAME_WIDTH : Math.max(FRAME_WIDTH, needed);
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('the layout of a table that changes', () => {
  it('goes back to a table when a shorter text replaces the wide cell', () => {
    const { container, rerender } = render(<Markdown text={tableOf({ cell: 'x'.repeat(90) })} />);
    expect(layoutOf(container)).toBe('stack');

    rerender(<Markdown text={tableOf({ cell: 'short' })} />);
    expect(layoutOf(container)).toBe('fit');
  });

  it('stays stacked while the new text is still too wide', () => {
    const { container, rerender } = render(<Markdown text={tableOf({ cell: 'x'.repeat(90) })} />);

    rerender(<Markdown text={tableOf({ cell: 'x'.repeat(120) })} />);
    expect(layoutOf(container)).toBe('stack');
  });
});
