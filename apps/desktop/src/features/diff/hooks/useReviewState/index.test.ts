// @vitest-environment happy-dom

const h = vi.hoisted(() => {
  const hostThreads: ReadonlyArray<DiffThread> = [];
  return {
    threads: [] as ReadonlyArray<DiffThread>,
    hostThreads,
    noteSubmit: vi.fn(),
    noteDelete: vi.fn(),
  };
});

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
vi.mock('../useDiffReviewThreads', () => ({
  useDiffReviewThreads: () => ({
    threads: h.hostThreads,
    onReply: vi.fn(),
    onResolve: vi.fn(),
    onOpenInComments: vi.fn(),
  }),
}));
vi.mock('../useDiffNotes', () => ({
  useDiffNotes: () => ({
    threads: h.threads,
    submitLabel: 'Add note',
    composerLabel: 'Note',
    allowFileLevel: true,
    onSubmit: h.noteSubmit,
    onDelete: h.noteDelete,
  }),
}));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { brandId, type FileDiff, type IsoDateTime, type SessionId } from '@goodboy/types';
import { STORE_IMPORT_TIMEOUT_MS, importStore } from '../../../../store/storyHarness';
import type { DiffThread } from '../../components/DiffView/types';
import type { TreeRow } from '../../lib/changeTree';
import { STORAGE_KEYS } from '../../../../shared/lib/storage-keys';
import type { SessionDiff } from '../useSessionDiff';
import { useReviewState } from '.';

const fileAt = (path: string): FileDiff => ({
  path,
  status: 'modified',
  additions: 1,
  deletions: 0,
  binary: false,
  hunks: [],
});

const threadAt = ({
  id,
  filePath,
  isResolved,
  source = 'note',
}: {
  readonly id: string;
  readonly filePath: string;
  readonly isResolved: boolean;
  readonly source?: DiffThread['source'];
}): DiffThread => ({
  id,
  filePath,
  anchor: null,
  body: 'Check the rounding',
  tone: 'neutral',
  author: 'You',
  isAgent: false,
  source,
  host: source === 'host' ? 'github' : null,
  createdAt: '2026-10-05T08:00:00.000Z' as IsoDateTime,
  statusLabel: 'Open',
  isResolved,
  canEdit: false,
  canReopen: false,
});

const diffOf = (): SessionDiff => ({
  files: [fileAt('src/ledger/export/page.tsx'), fileAt('src/ledger/ledger.ts')],
  patch: '',
  loading: false,
  isRefreshing: false,
  bodies: null,
  error: null,
  patchError: null,
  view: { kind: 'branch' },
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

const STABLE_DIFF = diffOf();

const SESSION = 'session-1' as SessionId;

const run = () =>
  renderHook(() =>
    useReviewState({
      sessionId: 'session-1' as SessionId,
      worktreePath: '/w/ledger',
      diff: diffOf(),
    }),
  );

let store: Awaited<ReturnType<typeof importStore>>;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  h.threads = [];
  h.hostThreads = [];
});

describe('useReviewState', () => {
  it('leaves a closed folder closed when the diff scrolls to a file inside it', () => {
    const { result } = run();
    act(() => result.current.toggleFolder('dir:src/ledger/export'));
    act(() => result.current.toggleFolder('dir:src/ledger'));
    expect(result.current.collapsed.has('dir:src/ledger')).toBe(true);

    act(() => result.current.setActivePath('src/ledger/export/page.tsx'));

    expect(result.current.collapsed.has('dir:src/ledger')).toBe(true);
    expect(result.current.collapsed.has('dir:src/ledger/export')).toBe(true);
    expect(result.current.activePath).toBe('src/ledger/export/page.tsx');
  });

  it('steps to a file inside a closed folder without opening it', () => {
    const scroll = vi.fn();
    const { result } = run();
    act(() => result.current.registerScroller(scroll));
    act(() => result.current.toggleFolder('dir:src/ledger/export'));

    act(() => result.current.stepTo('src/ledger/export/page.tsx'));

    expect(result.current.collapsed.has('dir:src/ledger/export')).toBe(true);
    expect(result.current.activePath).toBe('src/ledger/export/page.tsx');
    expect(scroll).toHaveBeenCalledWith('src/ledger/export/page.tsx');
  });

  it('opens the folders above a file a link from another page asks for', () => {
    const { result, rerender } = renderHook(
      ({ focusPath }: { readonly focusPath: string | null }) =>
        useReviewState({
          sessionId: 'session-1' as SessionId,
          worktreePath: '/w/ledger',
          diff: { ...STABLE_DIFF, focusPath },
        }),
      { initialProps: { focusPath: null as string | null } },
    );
    act(() => result.current.toggleFolder('dir:src/ledger/export'));
    expect(result.current.collapsed.has('dir:src/ledger/export')).toBe(true);

    rerender({ focusPath: 'src/ledger/export/page.tsx' });

    expect(result.current.collapsed.has('dir:src/ledger/export')).toBe(false);
  });

  it('keeps the folds the reader closed after the view mounts again', () => {
    const first = run();
    act(() => first.result.current.toggleFolder('dir:src/ledger/export'));
    first.unmount();

    const second = run();

    expect(second.result.current.collapsed.has('dir:src/ledger/export')).toBe(true);
  });

  it('jumps by marking the file active, opening its folder and calling the diff scroller', () => {
    const scroll = vi.fn();
    const { result } = run();
    act(() => result.current.registerScroller(scroll));
    act(() => result.current.setActivePath('src/ledger/export/page.tsx'));
    act(() => result.current.toggleFolder('dir:src/ledger/export'));

    act(() => result.current.jumpTo('src/ledger/export/page.tsx'));

    expect(result.current.collapsed.has('dir:src/ledger/export')).toBe(false);
    expect(scroll).toHaveBeenCalledWith('src/ledger/export/page.tsx');
  });

  it('stops calling a scroller that was unregistered', () => {
    const scroll = vi.fn();
    const { result } = run();
    act(() => result.current.registerScroller(scroll));
    act(() => result.current.registerScroller(null));

    act(() => result.current.jumpTo('src/ledger/ledger.ts'));

    expect(scroll).not.toHaveBeenCalled();
    expect(result.current.activePath).toBe('src/ledger/ledger.ts');
  });

  it('counts open notes per file and ignores resolved ones', () => {
    h.threads = [
      threadAt({ id: 'a', filePath: 'src/ledger/ledger.ts', isResolved: false }),
      threadAt({ id: 'b', filePath: 'src/ledger/ledger.ts', isResolved: false }),
      threadAt({ id: 'c', filePath: 'src/ledger/ledger.ts', isResolved: true }),
    ];
    const { result } = run();

    expect(result.current.kindsOf('src/ledger/ledger.ts').notes).toBe(2);
    expect(result.current.kindsOf('src/ledger/export/page.tsx').notes).toBe(0);
  });

  it('counts the open threads of both kinds on one file and names each kind', () => {
    h.threads = [threadAt({ id: 'a', filePath: 'src/ledger/ledger.ts', isResolved: false })];
    h.hostThreads = [
      threadAt({
        id: 'review:1',
        filePath: 'src/ledger/ledger.ts',
        isResolved: false,
        source: 'host',
      }),
      threadAt({
        id: 'review:2',
        filePath: 'src/ledger/ledger.ts',
        isResolved: true,
        source: 'host',
      }),
    ];
    const { result } = run();

    expect(result.current.kindsOf('src/ledger/ledger.ts')).toEqual({
      notes: 1,
      host: 1,
      hostLabel: 'GitHub',
      tone: null,
    });
    expect(result.current.kindsOf('src/ledger/export/page.tsx')).toEqual({
      notes: 0,
      host: 0,
      hostLabel: null,
      tone: null,
    });
  });

  it('merges the verbs of both kinds into one set of comments', () => {
    const { result } = run();

    expect(result.current.comments.onSubmit).toBe(h.noteSubmit);
    expect(result.current.comments.onReply).toBeDefined();
    expect(result.current.comments.onResolve).toBeDefined();
    expect(result.current.comments.onOpenInComments).toBeDefined();
  });

  it('builds the tree from the diff files', () => {
    const { result } = run();

    expect(result.current.tree.files.map((file) => file.path)).toEqual([
      'src/ledger/export/page.tsx',
      'src/ledger/ledger.ts',
    ]);
  });
});

describe('useReviewState filters', () => {
  const FILES = [
    fileAt('src/ledger/export/page.tsx'),
    fileAt('src/ledger/ledger.ts'),
    fileAt('pnpm-lock.yaml'),
  ];
  const STABLE: SessionDiff = {
    ...diffOf(),
    files: FILES,
    viewed: {
      stateOf: (file) => (file.path === 'src/ledger/ledger.ts' ? 'viewed' : 'none'),
      onToggle: vi.fn(),
    },
  };
  const runStable = () =>
    renderHook(() =>
      useReviewState({
        sessionId: 'session-1' as SessionId,
        worktreePath: '/w/ledger',
        diff: STABLE,
      }),
    );
  const shown = (result: { readonly current: ReturnType<typeof useReviewState> }) =>
    result.current.tree.files.map((file) => file.path);

  it('filters the tree files by the typed query and keeps the full list for the head', () => {
    const { result } = runStable();

    act(() => result.current.setQuery('exp'));

    expect(shown(result)).toEqual(['src/ledger/export/page.tsx']);
    expect(result.current.allFiles).toHaveLength(3);
    expect(result.current.isFiltering).toBe(true);
  });

  it('keeps only files that are not viewed when Unviewed is on', () => {
    const { result } = runStable();

    act(() => result.current.setIsLeftOnly(true));

    expect(shown(result)).toEqual(['src/ledger/export/page.tsx', 'pnpm-lock.yaml']);
  });

  it('combines the chips with the query and drops all of them on clear', () => {
    const { result } = runStable();

    act(() => {
      result.current.setQuery('ledger');
      result.current.setIsLeftOnly(true);
    });
    expect(shown(result)).toEqual(['src/ledger/export/page.tsx']);

    act(() => result.current.clearFilters());

    expect(shown(result)).toHaveLength(3);
    expect(result.current.isFiltering).toBe(false);
    expect(result.current.query).toBe('');
  });

  it('starts with the Generated row closed, keeps it closed while scrolling and opens it on a jump', () => {
    const { result } = runStable();
    expect(result.current.collapsed.has('group:generated')).toBe(true);

    act(() => result.current.setActivePath('pnpm-lock.yaml'));
    expect(result.current.collapsed.has('group:generated')).toBe(true);

    act(() => result.current.jumpTo('pnpm-lock.yaml'));
    expect(result.current.collapsed.has('group:generated')).toBe(false);
  });

  describe('tree.files identity with no filter on', () => {
    const runWith = () =>
      renderHook(
        ({ diff }) =>
          useReviewState({ sessionId: 'session-1' as SessionId, worktreePath: '/w/ledger', diff }),
        { initialProps: { diff: STABLE } },
      );

    it('keeps the same array when a file is marked viewed', () => {
      const { result, rerender } = runWith();
      const before = result.current.tree.files;

      rerender({
        diff: {
          ...STABLE,
          viewed: {
            stateOf: (file) => (file.path === 'pnpm-lock.yaml' ? 'viewed' : 'none'),
            onToggle: vi.fn(),
          },
        },
      });

      expect(result.current.tree.files).toBe(before);
    });

    it('keeps the same array when the threads are replaced by an equal list', () => {
      h.threads = [threadAt({ id: 'a', filePath: 'src/ledger/ledger.ts', isResolved: false })];
      const { result, rerender } = runWith();
      const before = result.current.tree.files;

      h.threads = [threadAt({ id: 'a', filePath: 'src/ledger/ledger.ts', isResolved: false })];
      rerender({ diff: STABLE });

      expect(result.current.tree.files).toBe(before);
    });

    it('keeps the same array when a note is added', () => {
      const { result, rerender } = runWith();
      const before = result.current.tree.files;

      h.threads = [threadAt({ id: 'b', filePath: 'pnpm-lock.yaml', isResolved: false })];
      rerender({ diff: STABLE });

      expect(result.current.tree.files).toBe(before);
      expect(result.current.kindsOf('pnpm-lock.yaml').notes).toBe(1);
    });

    it('builds a new array only when a filter is on', () => {
      const { result, rerender } = runWith();
      act(() => result.current.setIsLeftOnly(true));
      const before = result.current.tree.files;

      rerender({
        diff: {
          ...STABLE,
          viewed: { stateOf: () => 'viewed', onToggle: vi.fn() },
        },
      });

      expect(result.current.tree.files).not.toBe(before);
      expect(result.current.tree.files).toHaveLength(0);
    });
  });
});

describe('useReviewState file-level comments', () => {
  const PULL_REQUEST = {
    sessionId: SESSION,
    provider: 'github' as const,
    externalId: '318',
    identifier: '#318',
    url: 'https://github.com/harborline/ledger-core/pull/318',
    title: 'Ledger export',
    createdAt: '2026-10-05T08:00:00.000Z' as IsoDateTime,
  };
  const FILE_DRAFT = {
    id: 'draft-file',
    sessionId: SESSION,
    provider: 'github' as const,
    repo: 'harborline/ledger-core',
    prNumber: 318,
    path: 'src/ledger/ledger.ts',
    line: 0,
    startLine: null,
    side: 'new' as const,
    body: 'Split this file',
    status: 'draft' as const,
    stale: false,
    origin: 'user' as const,
    createdAt: '2026-10-05T08:00:00.000Z' as IsoDateTime,
  };
  const stubDrafts = () => {
    const addReviewDraft = vi.fn(async () => FILE_DRAFT);
    const updateReviewDraft = vi.fn(async () => undefined);
    const discardReviewDraft = vi.fn(async () => undefined);
    store.setState({
      addReviewDraft,
      updateReviewDraft,
      discardReviewDraft,
      loadReviewDrafts: vi.fn(async () => undefined),
    });
    return { addReviewDraft, updateReviewDraft, discardReviewDraft };
  };
  const withPullRequest = () =>
    store.setState({ sessionExternalTasks: { [SESSION]: [PULL_REQUEST] } });

  afterEach(() => {
    store.setState({ sessionExternalTasks: {}, reviewDrafts: {} });
    h.noteSubmit.mockClear();
    h.noteDelete.mockClear();
  });

  it('keeps a file comment as a local note when the branch has no pull request', async () => {
    const drafts = stubDrafts();
    const { result } = run();

    await act(async () => {
      await result.current.comments.onSubmit('src/ledger/ledger.ts', null, 'Split this file');
    });

    expect(h.noteSubmit).toHaveBeenCalledWith('src/ledger/ledger.ts', null, 'Split this file');
    expect(drafts.addReviewDraft).not.toHaveBeenCalled();
    expect(result.current.comments.fileComposer).toBeUndefined();
  });

  it('keeps a file comment a local note when the branch has a pull request too', async () => {
    const drafts = stubDrafts();
    withPullRequest();
    const { result } = run();

    await act(async () => {
      await result.current.comments.onSubmit('src/ledger/ledger.ts', null, 'Split this file');
    });

    expect(h.noteSubmit).toHaveBeenCalledWith('src/ledger/ledger.ts', null, 'Split this file');
    expect(drafts.addReviewDraft).not.toHaveBeenCalled();
    expect(result.current.comments.fileComposer).toBeUndefined();
    expect(result.current.comments.composerLabel).toBe('Note');
    expect(result.current.comments.submitLabel).toBe('Add note');
  });

  it('still saves a line comment as a note when the branch has a pull request', async () => {
    stubDrafts();
    withPullRequest();
    const { result } = run();
    const anchor = { side: 'new' as const, lineNumber: 12 };

    await act(async () => {
      await result.current.comments.onSubmit('src/ledger/ledger.ts', anchor, 'Guard this');
    });

    expect(h.noteSubmit).toHaveBeenCalledWith('src/ledger/ledger.ts', anchor, 'Guard this');
  });

  it('shows a file-level draft as a thread on the file with no anchor and counts it', () => {
    stubDrafts();
    withPullRequest();
    store.setState({ reviewDrafts: { [SESSION]: [FILE_DRAFT] } });
    const { result } = run();

    const shown = result.current.comments.threads.find((thread) => thread.id === 'draft-file');
    expect(shown).toMatchObject({
      filePath: 'src/ledger/ledger.ts',
      anchor: null,
      body: 'Split this file',
      canEdit: true,
    });
    expect(result.current.kindsOf('src/ledger/ledger.ts').notes).toBe(1);
  });

  it('leaves line drafts to the Write review view', () => {
    stubDrafts();
    withPullRequest();
    store.setState({ reviewDrafts: { [SESSION]: [{ ...FILE_DRAFT, id: 'line-draft', line: 7 }] } });
    const { result } = run();

    expect(result.current.comments.threads.map((thread) => thread.id)).not.toContain('line-draft');
  });

  it('edits and discards a file draft through the draft store, and other threads through notes', async () => {
    const drafts = stubDrafts();
    withPullRequest();
    store.setState({ reviewDrafts: { [SESSION]: [FILE_DRAFT] } });
    const { result } = run();

    await act(async () => {
      await result.current.comments.onEdit?.('draft-file', 'Split it in two');
    });
    act(() => result.current.comments.onDelete?.('draft-file'));
    act(() => result.current.comments.onDelete?.('a-note'));

    expect(drafts.updateReviewDraft).toHaveBeenCalledWith('draft-file', 'Split it in two');
    expect(drafts.discardReviewDraft).toHaveBeenCalledWith('draft-file');
    expect(h.noteDelete).toHaveBeenCalledWith('a-note');
    expect(h.noteDelete).not.toHaveBeenCalledWith('draft-file');
  });
});

describe('useReviewState on a change over 60 files', () => {
  const files = [
    ...Array.from({ length: 58 }, (_, index) => fileAt(`apps/web/c${index}.ts`)),
    ...Array.from({ length: 4 }, (_, index) => fileAt(`docs/part${index}.md`)),
  ];
  const runWith = (shown: ReadonlyArray<FileDiff>) =>
    renderHook(() =>
      useReviewState({
        sessionId: brandId<SessionId>({ value: 'session-1' }),
        worktreePath: '/w/ledger',
        diff: { ...diffOf(), files: shown },
      }),
    );
  const labels = (rows: ReadonlyArray<TreeRow>): ReadonlyArray<string> =>
    rows.flatMap((row) => (row.kind === 'folder' ? [row.label] : []));

  it('sorts by what matters with the code open and the rest closed, and remembers Show folders', () => {
    const first = runWith(files);
    expect(labels(first.result.current.tree.rows)).toEqual(['Code', 'Config and docs']);
    expect([...first.result.current.collapsed]).toEqual(['group:config']);

    act(() => first.result.current.order?.onToggle());
    expect(labels(first.result.current.tree.rows)).toEqual(['apps/web', 'docs']);
    first.unmount();

    expect(labels(runWith(files).result.current.tree.rows)).toEqual(['apps/web', 'docs']);
  });

  it('keeps the folders and offers no order on a small change', () => {
    const { result } = runWith(files.slice(0, 60));

    expect(result.current.order).toBeNull();
    expect(labels(result.current.tree.rows)).toEqual(['apps/web', 'docs']);
  });
});

describe('useReviewState on a big change, by folder', () => {
  beforeEach(() => localStorage.setItem(STORAGE_KEYS.diffFilesByFolders, 'true'));

  const bigFiles = [
    ...Array.from({ length: 320 }, (_, index) => fileAt(`apps/web/c${index}.ts`)),
    ...Array.from({ length: 20 }, (_, index) => fileAt(`apps/api/r${index}.ts`)),
  ];

  const runBig = (files: ReadonlyArray<FileDiff>) =>
    renderHook(
      ({ current }) =>
        useReviewState({
          sessionId: 'session-1' as SessionId,
          worktreePath: '/w/ledger',
          diff: current,
        }),
      { initialProps: { current: { ...diffOf(), files } } },
    );

  const reload = (files: ReadonlyArray<FileDiff>) => ({
    current: { ...diffOf(), files },
  });

  it('starts with the folders over 50 files closed', () => {
    const { result } = runBig(bigFiles);

    expect([...result.current.collapsed]).toEqual(['dir:apps/web']);
  });

  it('opens a closed folder when the diff jumps into it', () => {
    const { result } = runBig(bigFiles);

    act(() => result.current.jumpTo('apps/web/c10.ts'));

    expect(result.current.collapsed.has('dir:apps/web')).toBe(false);
  });

  it('keeps what the reader opened when a different set of files arrives', () => {
    const { result, rerender } = runBig(bigFiles);
    act(() => result.current.toggleFolder('dir:apps/web'));
    expect(result.current.collapsed.size).toBe(0);

    rerender(reload([...bigFiles, fileAt('apps/web/new.ts')]));

    expect(result.current.collapsed.size).toBe(0);
  });

  it('keeps what the reader opened when the same files reload', () => {
    const { result, rerender } = runBig(bigFiles);
    act(() => result.current.toggleFolder('dir:apps/web'));

    rerender(reload([...bigFiles]));

    expect(result.current.collapsed.size).toBe(0);
  });

  it('leaves a small change fully open', () => {
    const { result } = runBig(bigFiles.slice(0, 80));

    expect(result.current.collapsed.size).toBe(0);
  });
});
