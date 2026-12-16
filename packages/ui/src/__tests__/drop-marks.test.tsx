// @vitest-environment happy-dom

import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DropChip } from '../dropRoom/DropChip';
import { DropMarks } from '../dropRoom/DropMarks';

const MARKS = [
  { kind: 'landing' as const, id: 'l', rect: { x: 0, y: 0, width: 100, height: 100 } },
];

type MediaParams = {
  readonly isReduced: boolean;
};

const matchMediaOf = ({ isReduced }: MediaParams) =>
  vi.fn().mockImplementation((query: string) => ({
    matches: isReduced && query.includes('prefers-reduced-motion'),
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('DropMarks motion', () => {
  it('fades a mark in by opacity only, never by position or size', () => {
    vi.stubGlobal('matchMedia', matchMediaOf({ isReduced: false }));
    const animate = vi.fn();
    HTMLElement.prototype.animate = animate;
    render(<DropMarks marks={MARKS} armedId={null} />);

    expect(animate).toHaveBeenCalledTimes(1);
    const [frames] = animate.mock.calls[0] ?? [];
    expect(JSON.stringify(frames)).toBe('[{"opacity":0},{"opacity":1}]');
  });

  it('draws in place with no animation under reduced motion', () => {
    vi.stubGlobal('matchMedia', matchMediaOf({ isReduced: true }));
    const animate = vi.fn();
    HTMLElement.prototype.animate = animate;
    render(<DropMarks marks={MARKS} armedId={null} />);

    expect(animate).not.toHaveBeenCalled();
    expect(document.querySelector('[data-drop-mark="landing"]')).not.toBeNull();
  });
});

describe('DropChip', () => {
  it('shows the title alone with no target and the sentence under it on a target', () => {
    const view = render(<DropChip x={10} y={10} title="Harborline" sentence={null} />);
    expect(view.container.querySelector('[data-drop-chip]')?.children).toHaveLength(1);

    view.rerender(<DropChip x={10} y={10} title="Harborline" sentence="Right of ledger-core" />);
    expect(view.container.querySelector('[data-drop-chip]')?.textContent).toBe(
      'HarborlineRight of ledger-core',
    );
  });
});
