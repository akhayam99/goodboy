// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).dbLibModuleMock(),
);

vi.mock('../../hooks/useDiffReviewThreads', () => ({
  useDiffReviewThreads: () => ({
    threads: [],
    onReply: vi.fn(),
    onResolve: vi.fn(),
    onOpenInComments: vi.fn(),
  }),
}));

vi.mock('../../hooks/useDiffNotes', () => ({
  useDiffNotes: () => noteComments,
}));

vi.mock('../../hooks/useDiffTokens', () => ({
  useDiffTokens: () => null,
  tokensForLine: () => null,
}));

vi.mock('./ChangesScopePill', () => ({
  ChangesScopePill: () => null,
}));

vi.mock('../DiffViewSelector', () => ({
  DiffViewSelector: () => <button type="button">Comparing</button>,
}));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { brandId, type FileDiff, type SessionId } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
} from '../../../../store/storyHarness';
import { installFakeResizeObserver } from '../../../../test/fakeResizeObserver';
import type { SessionDiff } from '../../hooks/useSessionDiff';
import type { DiffComments, DiffThread } from '../DiffView/types';
import { ChangesPage } from './index';

const SESSION_ID = brandId<SessionId>({ value: 'session-1' });
const WORKTREE = '/w/ledger';
const LEDGER = 'ledger-core/src/ledger.ts';
const GONE = 'ledger-core/src/retired.ts';

type ThreadParams = {
  readonly id: string;
  readonly filePath: string;
  readonly waiting: DiffThread['waiting'];
};

type DiffParams = {
  readonly files: ReadonlyArray<FileDiff>;
  readonly view?: SessionDiff['view'];
};

const FILE: FileDiff = {
  path: LEDGER,
  status: 'modified',
  additions: 1,
  deletions: 1,
  binary: false,
  hunks: [
    {
      header: '@@ -1 +1 @@',
      oldStart: 1,
      oldLines: 1,
      newStart: 1,
      newLines: 1,
      lines: [
        { kind: 'del', oldLine: 1, newLine: null, text: 'old' },
        { kind: 'add', oldLine: null, newLine: 1, text: 'new' },
      ],
    },
  ],
};

const threadOf = ({ id, filePath, waiting }: ThreadParams): DiffThread => ({
  id,
  filePath,
  anchor: { side: 'new', lineNumber: 1 },
  body: `Comment ${id}`,
  tone: 'neutral',
  author: 'You',
  isAgent: false,
  source: 'note',
  host: null,
  createdAt: '2026-10-10T09:00:00.000Z',
  statusLabel: waiting === 'answer' ? 'Answered' : waiting === 'fix' ? 'Fix ready' : '',
  isResolved: false,
  waiting,
  canEdit: false,
  canReopen: false,
});

const commentsOf = (threads: ReadonlyArray<DiffThread>): DiffComments => ({
  threads,
  submitLabel: 'Add comment',
  composerLabel: 'Comment',
  allowFileLevel: true,
  onSubmit: vi.fn(),
});

let noteComments: DiffComments = commentsOf([]);

const diffOf = ({ files, view = { kind: 'branch' } }: DiffParams): SessionDiff => ({
  files,
  patch: '',
  loading: false,
  isRefreshing: false,
  bodies: null,
  error: null,
  view,
  setView: vi.fn(),
  alternate: null,
  commits: [],
  status: null,
  metaError: null,
  refresh: vi.fn(),
  viewed: { stateOf: () => 'none', onToggle: vi.fn() },
  focusPath: null,
  focusThreadId: null,
  clearFocus: vi.fn(),
});

const mount = ({ files, view }: DiffParams): void => {
  render(
    <ChangesPage
      sessionId={SESSION_ID}
      workingDir={WORKTREE}
      worktreePath={WORKTREE}
      diff={diffOf({ files, ...(view !== undefined && { view }) })}
    />,
  );
};

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  localStorage.clear();
  installFakeResizeObserver();
  stubStoryInvoke({ explore_list: [], detect_editors: [] });
  Element.prototype.scrollIntoView = vi.fn();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('the results of comments on Changes', () => {
  it('counts the waiting results in the toolbar and jumps to the next one', async () => {
    noteComments = commentsOf([
      threadOf({ id: 'fix-1', filePath: LEDGER, waiting: 'fix' }),
      threadOf({ id: 'answer-1', filePath: LEDGER, waiting: 'answer' }),
      threadOf({ id: 'open-1', filePath: LEDGER, waiting: null }),
    ]);
    mount({ files: [FILE] });

    const button = screen.getByRole('button', { name: '1 fix ready, 1 answer' });
    fireEvent.click(button);
    await waitFor(() =>
      expect(document.activeElement?.getAttribute('data-thread-id')).toBe('fix-1'),
    );
    fireEvent.click(button);
    await waitFor(() =>
      expect(document.activeElement?.getAttribute('data-thread-id')).toBe('answer-1'),
    );
  });

  it('draws no results button when nothing waits', () => {
    noteComments = commentsOf([threadOf({ id: 'open-1', filePath: LEDGER, waiting: null })]);
    mount({ files: [FILE] });

    expect(document.querySelector('[data-diff-results]')).toBeNull();
  });

  it('lists a comment whose file left the diff first, with its path', async () => {
    noteComments = commentsOf([threadOf({ id: 'gone-1', filePath: GONE, waiting: 'fix' })]);
    mount({ files: [FILE] });

    const block = screen.getByRole('region', { name: 'No longer in this diff' });
    expect(within(block).getByText(GONE)).toBeDefined();
    expect(within(block).getByText('Comment gone-1')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: '1 fix ready' }));
    await waitFor(() =>
      expect(document.activeElement?.getAttribute('data-thread-id')).toBe('gone-1'),
    );
  });

  it('still shows the comments when the diff has no file left', () => {
    noteComments = commentsOf([threadOf({ id: 'gone-1', filePath: GONE, waiting: null })]);
    mount({ files: [] });

    const block = screen.getByRole('region', { name: 'No longer in this diff' });
    expect(within(block).getByText('Comment gone-1')).toBeDefined();
  });

  it('does not call a file gone while a single commit is on screen', () => {
    noteComments = commentsOf([threadOf({ id: 'gone-1', filePath: GONE, waiting: 'fix' })]);
    mount({ files: [FILE], view: { kind: 'commit', sha: 'e37b92c05a1f' } });

    expect(screen.queryByRole('region', { name: 'No longer in this diff' })).toBeNull();
    expect(document.querySelector('[data-diff-results]')).toBeNull();
  });
});
