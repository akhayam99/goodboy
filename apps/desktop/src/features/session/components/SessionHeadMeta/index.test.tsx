// @vitest-environment happy-dom

import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { SessionHeadMeta } from '.';

afterEach(cleanup);

const separatorsOf = (root: HTMLElement): number =>
  [...root.querySelectorAll('[aria-hidden="true"]')].filter((node) => node.textContent === '·')
    .length;

describe('SessionHeadMeta', () => {
  it('shows the display name of a known model, not its id', () => {
    const { container } = render(<SessionHeadMeta model="claude-opus-5-5" />);

    expect(container.textContent).toBe('Opus 5.5');
  });

  it('shows the same name the turn header shows for an id the registry does not list', () => {
    const { container } = render(<SessionHeadMeta model="claude-sonnet-9-9" />);

    expect(container.textContent).toBe('Sonnet 9.9');
  });

  it('falls back to a readable form of an unknown id', () => {
    const { container } = render(<SessionHeadMeta model="acme-ledger-core" />);

    expect(container.textContent).toBe('Acme Ledger Core');
  });

  it('puts one separator between two items', () => {
    const { container } = render(
      <SessionHeadMeta branch="cascadia/ledger-rounding" model="claude-sonnet-5-5" />,
    );

    expect(separatorsOf(container)).toBe(1);
    expect(container.textContent?.startsWith('·')).toBe(false);
    expect(container.textContent?.endsWith('·')).toBe(false);
  });

  it('draws no separator for a missing branch, model or origin', () => {
    const onlyBranch = render(<SessionHeadMeta branch="cascadia/ledger-rounding" model="" />);
    expect(separatorsOf(onlyBranch.container)).toBe(0);
    cleanup();

    const onlyModel = render(<SessionHeadMeta branch={null} model="claude-sonnet-5-5" />);
    expect(separatorsOf(onlyModel.container)).toBe(0);
    cleanup();

    const noOrigin = render(
      <SessionHeadMeta branch="cascadia/ledger-rounding" model="claude-sonnet-5-5" origin={null} />,
    );
    expect(separatorsOf(noOrigin.container)).toBe(1);
  });

  it('separates an origin from what comes before it, and only then', () => {
    const { container } = render(
      <SessionHeadMeta
        branch="cascadia/ledger-rounding"
        model={null}
        origin={<span>Comment on ledger.ts</span>}
      />,
    );

    expect(separatorsOf(container)).toBe(1);
    expect(screen.queryByText('Comment on ledger.ts')).not.toBeNull();
  });

  it('draws nothing when no item is present', () => {
    const { container } = render(<SessionHeadMeta branch="" model={null} />);

    expect(container.innerHTML).toBe('');
  });
});
