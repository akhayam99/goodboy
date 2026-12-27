// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { ReactElement } from 'react';
import type { FileDiff } from '@goodboy/types';
import { ObjectMenuProvider } from '../../../actions/components/ObjectMenuProvider';
import { DiffView } from '.';
import type { DiffComments, DiffThread } from './types';

vi.mock('../../hooks/useDiffTokens', () => ({
  useDiffTokens: () => null,
  tokensForLine: () => null,
}));

const PATH = 'payments-api/src/refunds.test.ts';

const BEFORE: FileDiff = {
  path: PATH,
  status: 'modified',
  additions: 1,
  deletions: 0,
  binary: false,
  hunks: [
    {
      header: '@@ -4,2 +4,3 @@',
      oldStart: 4,
      oldLines: 2,
      newStart: 4,
      newLines: 3,
      lines: [
        { kind: 'context', oldLine: 4, newLine: 4, text: 'it("rounds a refund", () => {' },
        { kind: 'add', oldLine: null, newLine: 5, text: '  expect(round(10.005)).toBe(10.01);' },
        { kind: 'context', oldLine: 5, newLine: 6, text: '});' },
      ],
    },
  ],
};

const DELETED: FileDiff = {
  path: PATH,
  status: 'deleted',
  additions: 0,
  deletions: 2,
  binary: false,
  hunks: [
    {
      header: '@@ -4,2 +0,0 @@',
      oldStart: 4,
      oldLines: 2,
      newStart: 0,
      newLines: 0,
      lines: [
        { kind: 'del', oldLine: 4, newLine: null, text: 'it("rounds a refund", () => {' },
        { kind: 'del', oldLine: 5, newLine: null, text: '});' },
      ],
    },
  ],
};

const NOTE: DiffThread = {
  id: 'note-1',
  filePath: PATH,
  anchor: { side: 'new', lineNumber: 5 },
  body: 'Move this case to the refunds suite',
  tone: 'neutral',
  author: 'You',
  isAgent: false,
  source: 'note',
  host: null,
  createdAt: '2026-10-10T09:00:00.000Z',
  statusLabel: 'Open',
  isResolved: false,
  canEdit: true,
  canReopen: false,
};

const commentsWith = (threads: ReadonlyArray<DiffThread>): DiffComments => ({
  threads,
  submitLabel: 'Add comment',
  composerLabel: 'Comment',
  allowFileLevel: true,
  onSubmit: vi.fn(),
  onEdit: vi.fn(async () => undefined),
  onReopen: vi.fn(),
  onDelete: vi.fn(),
  onReply: vi.fn(async () => undefined),
  onResolve: vi.fn(async () => undefined),
  onOpenInComments: vi.fn(),
});

const renderWithMenu = (ui: ReactElement) => render(<ObjectMenuProvider>{ui}</ObjectMenuProvider>);

beforeEach(() => {
  localStorage.clear();
  Element.prototype.scrollIntoView = vi.fn();
});

afterEach(cleanup);

const noteCard = (): HTMLElement => screen.getByRole('article', { name: / from You$/ });

describe('a comment on a file that was deleted after the comment', () => {
  it('sits on its line while the file is still there', () => {
    renderWithMenu(<DiffView files={[BEFORE]} comments={commentsWith([NOTE])} />);

    expect(within(noteCard()).queryByText('Outdated')).toBeNull();
  });

  it('folds under the file, one press away, once the diff shows the file as deleted', () => {
    const { rerender } = renderWithMenu(
      <DiffView files={[BEFORE]} comments={commentsWith([NOTE])} />,
    );

    rerender(
      <ObjectMenuProvider>
        <DiffView files={[DELETED]} comments={commentsWith([NOTE])} />
      </ObjectMenuProvider>,
    );

    screen.getByText('1 comment on lines that are gone');
    fireEvent.click(screen.getByRole('button', { name: 'Show' }));
    within(noteCard()).getByText('Move this case to the refunds suite');
  });
});
