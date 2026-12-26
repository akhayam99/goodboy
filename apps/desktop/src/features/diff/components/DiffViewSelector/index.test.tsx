// @vitest-environment happy-dom

import type { ComponentProps } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { BranchCommit, WorktreeStatus } from '@goodboy/types';
import { DiffViewSelector } from './index';

afterEach(cleanup);

type Props = ComponentProps<typeof DiffViewSelector>;

type CommitParams = {
  readonly index: number;
};

const commitOf = ({ index }: CommitParams): BranchCommit => ({
  sha: `${index}bc123456789`,
  shortSha: `${index}bc1234`,
  subject: `change number ${index}`,
  author: 'Ada',
  timestamp: Date.now() / 1000 - 60,
  pushed: false,
  parentSha: null,
});

const DIRTY: WorktreeStatus = {
  branch: 'hl/credit-once',
  head: null,
  headSubject: null,
  upstream: null,
  mainDistance: { kind: 'known', ahead: 2, behind: 0 },
  upstreamDistance: { kind: 'known', ahead: 2, behind: 0 },
  workingTree: { kind: 'known', staged: 1, unstaged: 1, untracked: 0, unmerged: 0, changed: 2 },
  inProgress: null,
};

const draw = (overrides: Partial<Props> = {}): Props => {
  const props: Props = {
    view: { kind: 'branch' },
    onChange: vi.fn(),
    commits: [commitOf({ index: 1 }), commitOf({ index: 2 })],
    status: DIRTY,
    baseBranch: 'develop',
    fileCount: 6,
    branches: [],
    onCopyPatch: vi.fn(),
    ...overrides,
  };
  render(<DiffViewSelector {...props} />);
  return props;
};

const openMenu = (): void => {
  fireEvent.click(screen.getByRole('button', { expanded: false }));
};

type ListParams = {
  readonly name: string;
};

const rowsOf = ({ name }: ListParams): ReadonlyArray<HTMLElement> =>
  within(screen.getByRole('group', { name })).getAllByRole('button');

describe('what the changes are compared with', () => {
  it.each([
    [{ kind: 'branch' }, 'Against develop'],
    [{ kind: 'working', scope: 'staged' }, 'Not committed'],
    [{ kind: 'commit', sha: '1bc123456789' }, 'Commit 1bc1234'],
  ] as const)('names %o', (view, label) => {
    draw({ view });
    screen.getByRole('button', { name: label });
  });

  it('never says main when no base is known', () => {
    draw({ baseBranch: null });
    screen.getByRole('button', { name: 'Against its base branch' });
  });

  it('lists everything, what is not committed with its count, and each commit', () => {
    draw();
    openMenu();

    expect(screen.getByRole('menuitemradio', { name: /^Everything/ }).textContent).toBe(
      'Everything against develop6 files',
    );
    expect(screen.getByRole('menuitemradio', { name: /^Not committed/ }).textContent).toContain(
      '2 files',
    );
    expect(rowsOf({ name: 'One commit' })).toHaveLength(2);
    expect(screen.queryByText(/staged/i)).toBeNull();
    expect(screen.queryByRole('searchbox')).toBeNull();
  });

  it.each([
    [/^Everything/, { kind: 'branch' }],
    [/^Not committed/, { kind: 'working', scope: 'all' }],
  ] as const)('picks %s', (name, view) => {
    const { onChange } = draw({ view: { kind: 'commit', sha: 'other' } });
    openMenu();
    fireEvent.click(screen.getByRole('menuitemradio', { name }));
    expect(onChange).toHaveBeenCalledWith(view);
  });

  it('picks one commit and marks the one it shows', () => {
    const { onChange } = draw({ view: { kind: 'commit', sha: '2bc123456789' } });
    openMenu();

    screen.getByRole('button', { name: /change number 2/, pressed: true });
    fireEvent.click(screen.getByRole('button', { name: /change number 1/ }));
    expect(onChange).toHaveBeenCalledWith({ kind: 'commit', sha: '1bc123456789' });
  });

  it('moves through the commits with the arrows', () => {
    draw();
    openMenu();
    const [first, second] = rowsOf({ name: 'One commit' });
    first?.focus();
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(second);
  });

  it('searches the commits from ten up, and gives the arrows to the list', () => {
    const { onChange } = draw({
      commits: Array.from({ length: 10 }, (_, index) => commitOf({ index })),
    });
    openMenu();
    const field = screen.getByRole('searchbox');

    fireEvent.change(field, { target: { value: 'number 7' } });
    expect(rowsOf({ name: 'One commit' })).toHaveLength(1);
    expect(screen.queryByRole('menuitemradio')).toBeNull();
    fireEvent.keyDown(field, { key: 'ArrowDown' });
    expect(document.activeElement?.textContent).toContain('change number 7');
    fireEvent.change(field, { target: { value: 'nothing like it' } });
    screen.getByText('No commit matches');
    fireEvent.change(field, { target: { value: 'number 3' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(onChange).toHaveBeenCalledWith({ kind: 'commit', sha: '3bc123456789' });
  });

  it('lists the branches of the session before the commits, by repository', () => {
    const onSelect = vi.fn();
    draw({
      branches: [
        {
          id: 'ledger-core',
          label: 'ledger-core',
          rows: [{ id: '/w/ledger-core', label: 'hl/round-cents', isCurrent: false, onSelect }],
        },
      ],
    });
    openMenu();

    expect(screen.getAllByRole('group').map((list) => list.getAttribute('aria-label'))).toEqual(
      expect.arrayContaining(['Branch in ledger-core', 'One commit']),
    );
    fireEvent.click(screen.getByRole('button', { name: 'hl/round-cents' }));
    expect(onSelect).toHaveBeenCalled();
  });

  it('copies what it shows as a patch, once there is one', () => {
    const { onCopyPatch } = draw();
    openMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Copy as patch' }));
    expect(onCopyPatch).toHaveBeenCalled();
    cleanup();

    draw({ onCopyPatch: null });
    openMenu();
    expect(screen.queryByRole('menuitem', { name: 'Copy as patch' })).toBeNull();
  });
});
