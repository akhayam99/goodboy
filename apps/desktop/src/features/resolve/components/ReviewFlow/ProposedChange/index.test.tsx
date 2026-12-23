// @vitest-environment happy-dom

import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { DiffHunkLine, FileDiff } from '@goodboy/types';
import { ProposedChange } from '.';

type FileParams = {
  readonly path: string;
  readonly additions: number;
  readonly status?: FileDiff['status'];
  readonly isBinary?: boolean;
};

const addedLines = ({ path, additions }: FileParams): ReadonlyArray<DiffHunkLine> =>
  Array.from({ length: additions }, (_, index) => ({
    kind: 'add' as const,
    oldLine: null,
    newLine: index + 1,
    text: `${path} line ${index + 1}`,
  }));

const fileOf = ({
  path,
  additions,
  status = 'modified',
  isBinary = false,
}: FileParams): FileDiff => ({
  path,
  status,
  additions,
  deletions: 0,
  binary: isBinary,
  hunks: isBinary
    ? []
    : [
        {
          header: `@@ -1,0 +1,${additions} @@`,
          oldStart: 1,
          oldLines: 0,
          newStart: 1,
          newLines: additions,
          lines: [...addedLines({ path, additions })],
        },
      ],
});

const FILES: ReadonlyArray<FileDiff> = [
  {
    path: 'notify-relay/src/retry.ts',
    status: 'modified',
    additions: 1,
    deletions: 0,
    binary: false,
    hunks: [
      {
        header: '@@ -10,1 +10,2 @@',
        oldStart: 10,
        oldLines: 1,
        newStart: 10,
        newLines: 2,
        lines: [
          { kind: 'context', oldLine: 10, newLine: 10, text: 'const settle = () => {' },
          {
            kind: 'add',
            oldLine: null,
            newLine: 11,
            text: "  metrics.increment('retry_backoff_exhausted');",
          },
        ],
      },
    ],
  },
];

const LARGE: ReadonlyArray<FileDiff> = [
  fileOf({ path: 'ledger-core/src/ledgerClient.ts', additions: 30 }),
  fileOf({ path: 'ledger-core/test/retry.test.ts', additions: 22 }),
];

afterEach(cleanup);

describe('ProposedChange', () => {
  it('hangs wrapped code under the code, not under the sign', () => {
    render(<ProposedChange files={FILES} isLoading={false} error={null} />);

    const group = screen.getByRole('group', { name: 'Proposed change' });
    const code = group.querySelector<HTMLElement>('p:last-of-type > span:last-child');
    expect(code?.textContent).toBe("  metrics.increment('retry_backoff_exhausted');");
    expect(code?.style.textIndent).toBe('-2ch');
    expect(code?.style.paddingInlineStart).toBe('2ch');
  });

  it('says so in one quiet line when the change misses the commented code', () => {
    render(<ProposedChange files={FILES} isLoading={false} error={null} isOffTarget />);

    screen.getByText("This change doesn't touch the commented code.");
  });

  it('adds no line when the change is on target', () => {
    render(<ProposedChange files={FILES} isLoading={false} error={null} />);

    expect(screen.queryByText("This change doesn't touch the commented code.")).toBeNull();
  });

  it('shows every file open and whole up to 40 changed lines, never the first 8', () => {
    const files = [
      fileOf({ path: 'ledger-core/src/ledgerClient.ts', additions: 30 }),
      fileOf({ path: 'ledger-core/test/retry.test.ts', additions: 10 }),
    ];
    render(<ProposedChange files={files} isLoading={false} error={null} />);

    screen.getByText('ledger-core/src/ledgerClient.ts line 30');
    screen.getByText('ledger-core/test/retry.test.ts line 10');
  });

  it('closes every file above 40 changed lines, tests and code alike, each with its counts', () => {
    render(<ProposedChange files={LARGE} isLoading={false} error={null} />);

    const rows = screen.getAllByRole('button', { name: /^Expand / });
    expect(rows.map((row) => row.getAttribute('aria-label'))).toEqual([
      'Expand ledger-core/src/ledgerClient.ts',
      'Expand ledger-core/test/retry.test.ts',
    ]);
    expect(rows.map((row) => row.textContent)).toEqual([
      expect.stringContaining('+30'),
      expect.stringContaining('+22'),
    ]);
    expect(screen.queryByText('ledger-core/src/ledgerClient.ts line 1')).toBeNull();
    expect(screen.queryByText('ledger-core/test/retry.test.ts line 1')).toBeNull();
  });

  it('opens one closed file whole on a click and leaves the others closed', () => {
    render(<ProposedChange files={LARGE} isLoading={false} error={null} />);

    fireEvent.click(screen.getByRole('button', { name: 'Expand ledger-core/src/ledgerClient.ts' }));

    screen.getByText('ledger-core/src/ledgerClient.ts line 1');
    screen.getByText('ledger-core/src/ledgerClient.ts line 30');
    expect(screen.queryByText('ledger-core/test/retry.test.ts line 1')).toBeNull();
  });

  it('says a binary file is binary instead of an empty body', () => {
    const files = [fileOf({ path: 'ledger-core/assets/mark.png', additions: 0, isBinary: true })];
    render(<ProposedChange files={files} isLoading={false} error={null} />);

    const card = screen.getByRole('region', { name: 'ledger-core/assets/mark.png' });
    within(card).getByText('Binary file');
  });

  it('folds a small change when asked, and a click opens it again', () => {
    render(<ProposedChange files={FILES} isLoading={false} error={null} isFolded />);

    expect(screen.queryByText('const settle = () => {')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Expand notify-relay/src/retry.ts' }));
    screen.getByText('const settle = () => {');
  });
});
