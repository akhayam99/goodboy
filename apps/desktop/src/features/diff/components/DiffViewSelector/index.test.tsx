// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { BranchCommit, DiffView } from '@goodboy/types';
import { DiffViewSelector } from './index';

afterEach(cleanup);

const workingView: DiffView = { kind: 'working', scope: 'all' };
const commits: ReadonlyArray<BranchCommit> = [
  {
    sha: 'abc123456789',
    shortSha: 'abc1234',
    subject: 'local change',
    author: 'Ada',
    timestamp: Date.now() / 1000 - 60,
    pushed: false,
    parentSha: null,
  },
  {
    sha: 'def567856789',
    shortSha: 'def5678',
    subject: 'origin change',
    author: 'Lin',
    timestamp: Date.now() / 1000 - 120,
    pushed: true,
    parentSha: 'abc123456789',
  },
];

describe('DiffViewSelector', () => {
  it('renders the current label in the trigger', () => {
    render(<DiffViewSelector view={workingView} onChange={vi.fn()} commits={[]} status={null} />);
    expect(screen.getByText('Working tree')).toBeDefined();
  });

  it('reads the real base above a branch diff, with its commit count', () => {
    render(
      <DiffViewSelector
        view={{ kind: 'branch' }}
        onChange={vi.fn()}
        commits={commits}
        status={null}
        baseBranch="develop"
      />,
    );

    expect(screen.getByText('Compared with develop')).toBeDefined();
    expect(screen.getByText('· All 2 commits')).toBeDefined();
    expect(screen.queryByText(/\bmain\b/)).toBeNull();
  });

  it('says 137 for a branch of 137 commits when the list is capped at 100', () => {
    const capped = Array.from({ length: 100 }, (_, index) => ({
      ...commits[0]!,
      sha: `sha${index}`,
      shortSha: `s${index}`,
    }));
    render(
      <DiffViewSelector
        view={{ kind: 'branch' }}
        onChange={vi.fn()}
        commits={capped}
        status={null}
        baseBranch="develop"
        commitTotal={137}
      />,
    );

    screen.getByText('· All 137 commits');
    fireEvent.click(screen.getByRole('button', { name: /Compared with/ }));
    screen.getByText('Showing latest 100');
  });

  it('keeps the scope as All commits and notes the cap when no total is known', () => {
    const capped = Array.from({ length: 100 }, (_, index) => ({
      ...commits[0]!,
      sha: `sha${index}`,
      shortSha: `s${index}`,
    }));
    render(
      <DiffViewSelector
        view={{ kind: 'branch' }}
        onChange={vi.fn()}
        commits={capped}
        status={null}
        baseBranch="develop"
      />,
    );

    screen.getByText('· All commits');
  });

  it('names the base branch in the branch option of the picker, never main by default', () => {
    render(
      <DiffViewSelector
        view={{ kind: 'branch' }}
        onChange={vi.fn()}
        commits={[]}
        status={null}
        baseBranch="release/2026.10"
      />,
    );
    fireEvent.click(screen.getByRole('button', { expanded: false }));

    expect(screen.getByText('branch vs release/2026.10')).toBeDefined();
    expect(screen.getByText(/everything this branch changes vs release\/2026.10/)).toBeDefined();
  });

  it('shows the commit, not a comparison, for a single commit view', () => {
    render(
      <DiffViewSelector
        view={{ kind: 'commit', sha: 'abc123456789' }}
        onChange={vi.fn()}
        commits={commits}
        status={null}
        baseBranch="main"
      />,
    );

    expect(screen.getByText('Commit abc1234')).toBeDefined();
    expect(screen.queryByText(/Compared with/)).toBeNull();
  });

  it('fires onChange with a new view when an option is picked', () => {
    const onChange = vi.fn();
    render(<DiffViewSelector view={workingView} onChange={onChange} commits={[]} status={null} />);
    fireEvent.click(screen.getByRole('button', { expanded: false }));
    fireEvent.click(screen.getByText('staged only'));
    expect(onChange).toHaveBeenCalledWith({ kind: 'working', scope: 'staged' });
  });

  it('keeps commit details and section semantics in the portaled picker', () => {
    render(
      <DiffViewSelector view={workingView} onChange={vi.fn()} commits={commits} status={null} />,
    );
    fireEvent.click(screen.getByRole('button', { expanded: false }));

    expect(screen.getByText('ready to push')).toBeDefined();
    expect(screen.getByText('abc1234')).toBeDefined();
    expect(screen.getByText('origin change')).toBeDefined();
    expect(screen.getByText('pushed')).toBeDefined();
  });

  it('preserves arrow and enter keyboard selection from the filter, branch preset first', () => {
    const onChange = vi.fn();
    render(
      <DiffViewSelector
        view={{ kind: 'working', scope: 'all' }}
        onChange={onChange}
        commits={[]}
        status={null}
      />,
    );
    fireEvent.click(screen.getByRole('button', { expanded: false }));
    const filter = screen.getByRole('searchbox', { name: 'Search commits' });
    fireEvent.keyDown(filter, { key: 'ArrowDown' });
    fireEvent.keyDown(filter, { key: 'Enter' });

    expect(onChange).toHaveBeenCalledWith({ kind: 'branch' });
  });

  it('reads top-down as branch, currently editing, ready to push, on origin', () => {
    render(
      <DiffViewSelector view={workingView} onChange={vi.fn()} commits={commits} status={null} />,
    );
    fireEvent.click(screen.getByRole('button', { expanded: false }));

    const labels = ['compare', 'currently editing', 'ready to push', 'on origin'].map(
      (label) => screen.getByText(label) as HTMLElement,
    );
    for (let index = 1; index < labels.length; index += 1) {
      const position = labels[index - 1]!.compareDocumentPosition(labels[index]!);
      expect(position & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
    const firstOption = screen
      .getAllByRole('button')
      .find((button) => button.getAttribute('aria-pressed') != null);
    expect(firstOption?.textContent).toContain('branch vs its base branch');
  });

  it('shows one quiet empty line when the filter matches no commits', () => {
    render(
      <DiffViewSelector view={workingView} onChange={vi.fn()} commits={commits} status={null} />,
    );
    fireEvent.click(screen.getByRole('button', { expanded: false }));
    const filter = screen.getByRole('searchbox', { name: 'Search commits' });
    fireEvent.change(filter, { target: { value: 'zzz-no-such-commit' } });

    expect(screen.getByText('no commits match')).toBeDefined();
    expect(screen.queryByText('ready to push')).toBeNull();
    expect(screen.queryByText('on origin')).toBeNull();
    expect(screen.getByText('branch vs its base branch')).toBeDefined();
    expect(screen.getByText('staged only')).toBeDefined();
  });

  it('keeps the filter scoped to commits and drops only the unmatched commit section', () => {
    render(
      <DiffViewSelector view={workingView} onChange={vi.fn()} commits={commits} status={null} />,
    );
    fireEvent.click(screen.getByRole('button', { expanded: false }));
    const filter = screen.getByRole('searchbox', { name: 'Search commits' });
    fireEvent.change(filter, { target: { value: 'origin change' } });

    expect(screen.getByText('on origin')).toBeDefined();
    expect(screen.getByText('origin change')).toBeDefined();
    expect(screen.queryByText('ready to push')).toBeNull();
    expect(screen.queryByText('no commits match')).toBeNull();
  });

  it('picks the branch and the compare choice from one menu', () => {
    const onSelect = vi.fn();
    const onChange = vi.fn();
    render(
      <DiffViewSelector
        place={{
          project: 'payments-api',
          branches: [
            {
              id: 'notify-relay',
              label: 'notify-relay',
              rows: [
                {
                  id: '/w/relay',
                  label: 'hl/surface-retry-state',
                  isCurrent: false,
                  onSelect,
                },
              ],
            },
          ],
        }}
        view={{ kind: 'branch' }}
        onChange={onChange}
        commits={[]}
        status={null}
        baseBranch="main"
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /payments-api.*Compared with main/ }));
    screen.getByText('branches in notify-relay');
    fireEvent.click(screen.getByText('hl/surface-retry-state'));

    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onChange).not.toHaveBeenCalled();
  });
});
