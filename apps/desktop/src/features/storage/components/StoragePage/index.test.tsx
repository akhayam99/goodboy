// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within, waitFor } from '@testing-library/react';
import type { ArtifactId, SessionId, WorkspaceId } from '@goodboy/types';
import { aProject } from '@goodboy/types/testing';
import type { StorageArtifact, StorageFolder } from '../../../../store/slices/storage/types';
import { ObjectMenuProvider } from '../../../actions/components/ObjectMenuProvider';

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.now();

const facts = (path: string, overrides: Partial<NonNullable<StorageFolder['facts']>> = {}) => ({
  path,
  exists: true,
  isRegistered: true,
  branch: null,
  lastCommitAt: NOW - 40 * DAY,
  localOnlyCommits: 0,
  changedFiles: 0,
  changedSample: null,
  ignoredFiles: 0,
  ignoredSample: null,
  reasons: [],
  verdict: 'safe' as const,
  ...overrides,
});

const folder = (name: string, overrides: Partial<StorageFolder> = {}): StorageFolder => {
  const path = `/repos/ledger-core/.goodboy/worktrees/${name}`;
  return {
    path,
    repoRoot: '/repos/ledger-core',
    branch: `goodboy/${name}`,
    origin: 'ledger',
    why: 'deleted-session',
    sessionId: null,
    sessionGoal: null,
    mountId: null,
    revision: null,
    ledgerId: name,
    workspaceId: 'harborline' as WorkspaceId,
    sessionActivityAt: null,
    sizeBytes: 4 * 1024 ** 3,
    sizedAt: NOW,
    facts: facts(path),
    keptAt: null,
    keptUntil: null,
    ...overrides,
  };
};

const { state } = vi.hoisted(() => ({
  state: {} as Record<string, unknown>,
}));

vi.mock('../../../../store', () => ({
  useAppStore: Object.assign(<T,>(selector: (s: typeof state) => T) => selector(state), {
    subscribe: () => () => undefined,
    getState: () => state,
  }),
  useWorkspaces: () => (state.workspaces as ReadonlyArray<unknown>) ?? [],
  useCurrentWorkspace: () => (state.currentWorkspace as unknown) ?? null,
  useActionRun: () => null,
}));

vi.mock('../../../../shared/components/Toast', () => ({
  useToast: () => ({ showToast: vi.fn() }),
}));

vi.mock('../CleanupSection', () => ({ CleanupSection: () => null }));

vi.mock('@tauri-apps/plugin-dialog', () => ({ open: vi.fn(async () => null) }));

import { StoragePage } from './index';
import { StorageHeaderActions } from './StorageHeaderActions';

const safeIdle = folder('rounding-drift', {
  facts: facts('/repos/ledger-core/.goodboy/worktrees/rounding-drift', { localOnlyCommits: 2 }),
});
const dirty = folder('ledger-close', {
  facts: facts('/repos/ledger-core/.goodboy/worktrees/ledger-close', {
    changedFiles: 12,
    changedSample: 'src/settle/close.rs',
    reasons: ['unstaged-changes'],
    verdict: 'dirty',
  }),
});
const untracked = folder('fx-rates', {
  why: 'no-session',
  facts: facts('/repos/ledger-core/.goodboy/worktrees/fx-rates', {
    isRegistered: false,
    lastCommitAt: null,
    reasons: ['not-registered'],
    verdict: 'not-tracked',
  }),
});
const recent = folder('charge-reconcile', {
  facts: facts('/repos/ledger-core/.goodboy/worktrees/charge-reconcile', {
    lastCommitAt: NOW - 9 * DAY,
  }),
});

const orphanArtifact = (id: string, overrides: Partial<StorageArtifact> = {}): StorageArtifact => ({
  id: id as ArtifactId,
  kind: 'report',
  title: 'Settlement batch sizing',
  sessionGoal: 'Settle batch retry',
  deletedAt: NOW - 52 * DAY,
  updatedAt: NOW - 61 * DAY,
  openedAt: null,
  keptAt: null,
  keptUntil: null,
  sessionId: 'session-gone' as SessionId,
  workspaceId: 'harborline' as WorkspaceId,
  workspaceName: 'Harborline',
  workspaceSlug: 'harborline',
  folder: `2026-07-01-settlement-batch-sizing-${id}`,
  sizeBytes: 96 * 1024,
  ...overrides,
});

const unusedReport = orphanArtifact('unused');
const openedReport = orphanArtifact('opened', {
  title: 'Payments API latency review',
  openedAt: NOW - 2 * DAY,
});
const freshPlan = orphanArtifact('fresh', {
  kind: 'plan',
  title: 'Close the ledger month',
  deletedAt: NOW - 3 * DAY,
  updatedAt: NOW - 3 * DAY,
});

beforeEach(() => {
  Object.assign(state, {
    projects: [],
    folderHistorySizes: {},
    loadFolderHistorySize: vi.fn(async () => undefined),
    storageArtifacts: [unusedReport, openedReport, freshPlan],
    storageDeletingArtifacts: {},
    markStorageArtifactOpened: vi.fn(async () => undefined),
    keepStorageArtifact: vi.fn(async () => undefined),
    deleteStorageArtifacts: vi.fn(async () => ({ deleted: 1, skipped: [], failed: [] })),
    storageStats: {
      databaseBytes: 187 * 1024 ** 2,
      archivedSessionCount: 41,
      archivedTranscriptRows: 10,
      archivedTranscriptBytes: 212 * 1024 ** 2,
      snapshotBytes: 204 * 1024 ** 2,
      snapshotCount: 2,
      savedVersionsBytes: 18_874_368,
      appDataFolder: '/app-data',
      diskFreeBytes: 61 * 1024 ** 3,
      checkedAt: NOW,
    },
    storageStatsLoading: false,
    storageFolders: [safeIdle, dirty, untracked, recent],
    storageRoots: [
      {
        repoRoot: '/repos/ledger-core',
        projectName: 'ledger-core',
        workspaceId: 'harborline',
        workspaceName: 'Harborline',
        isDisconnected: false,
      },
    ],
    storageFocus: null,
    storageOutcome: null,
    terminalTabs: {},
    closeTerminalTab: vi.fn(),
    undoStorageRemoval: vi.fn(async () => undefined),
    storageRemovingPaths: {},
    storageMeasuringPath: null,
    settings: {},
    loadStorage: vi.fn(async () => undefined),
    storageOtherTools: { status: 'idle', tools: [] },
    loadOtherTools: vi.fn(async () => undefined),
    cancelOtherTools: vi.fn(async () => undefined),
    reportError: vi.fn(async () => undefined),
    runAction: async ({ task }: { readonly task: () => Promise<string | null> }) => {
      await task();
      return 'applied';
    },
    focusStorage: vi.fn(),
    dismissStorageOutcome: vi.fn(),
    removeStorageFolders: vi.fn(async () => ({ removed: 1, freedBytes: 0, kept: [] })),
    keepStorageFolder: vi.fn(async () => undefined),
    pruneArchivedTranscripts: vi.fn(async () => 0),
    saveSetting: vi.fn(async () => undefined),
    scanStorageRepository: vi.fn(async () => undefined),
    setCurrentSession: vi.fn(async () => undefined),
    storageScope: null,
    setStorageScope: vi.fn(),
    branchScans: {},
    loadProjectBranches: vi.fn(async () => undefined),
    deleteBranches: vi.fn(async () => ({ deleted: [], kept: [] })),
    restoreDeletedBranches: vi.fn(async () => undefined),
    forgetDeletedBranches: vi.fn(async () => undefined),
    deletedBranches: {},
    loadDeletedBranches: vi.fn(async () => undefined),
    currentWorkspaceId: null,
    workspaces: [],
    currentWorkspace: null,
    workspaceOverrides: {},
  });
});

afterEach(() => {
  cleanup();
});

describe('StoragePage', () => {
  it('states every folder with a word', () => {
    render(<StoragePage />);

    expect(screen.getByText('12 files not committed')).toBeDefined();
    expect(screen.getByText("Git doesn't track this folder")).toBeDefined();
    expect(screen.getByText(/2 commits only on this Mac/)).toBeDefined();
    expect(screen.getByText(/idle under 30 days/)).toBeDefined();
  });

  it('puts a folder that a project uses in In use, with its name, and out of To review', () => {
    const path = '/repos/ledger-core/.goodboy/worktrees/used-tree';
    const used = folder('used-tree', {
      facts: facts(path, { reasons: ['used-by-project'], verdict: 'unavailable' }),
    });
    state.storageFolders = [used, recent];
    state.projects = [aProject({ name: 'ledger-exports', rootPath: path })];
    render(<StoragePage />);

    expect(screen.queryByText('goodboy/used-tree')).toBeNull();
    fireEvent.click(screen.getByRole('tab', { name: /In use/ }));

    screen.getByText('goodboy/used-tree');
    screen.getByText('ledger-exports uses this folder');
    expect(screen.queryByText('Deleted session')).toBeNull();
  });

  it('names a windows folder by its name, its whole place on hover', async () => {
    const path = 'C:\\Users\\Rowan Vale\\.goodboy\\wt\\1a2b3c4d';
    state.storageFolders = [
      folder('windows', {
        path,
        repoRoot: 'D:\\work\\notify-relay',
        branch: '',
        facts: facts(path),
      }),
    ];
    state.storageRoots = [];
    render(<StoragePage />);

    screen.getByRole('group', { name: 'notify-relay' });
    fireEvent.mouseEnter(screen.getByText('1a2b3c4d'));
    expect((await screen.findByRole('tooltip')).textContent).toBe(path);
  });

  it('names a safe folder in the status column and shows saved versions once', () => {
    render(<StoragePage />);

    expect(screen.getAllByText('Safe to remove').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Saved versions')).toHaveLength(1);
    const history = within(screen.getByRole('region', { name: 'Transcripts and app data' }));
    history.getByText('Saved versions');
    history.getByText('18 MB');
  });

  it('sums the transcripts, saved versions and app data rows into the section total', () => {
    render(<StoragePage />);

    const history = screen.getByRole('region', { name: 'Transcripts and app data' });
    const rowBytes = 212 + 18 + (187 + 204);
    within(history).getByText(`${rowBytes} MB`);
  });

  it('keeps the saved versions row when a folder size read is rejected', () => {
    const rejectedRead = vi.fn(async () => {
      throw new Error('folder unreadable');
    });
    Object.assign(state, {
      projects: [
        aProject({ name: 'acme-notes', kind: 'folder', rootPath: '/mock/Documents/acme-notes' }),
      ],
      loadFolderHistorySize: rejectedRead,
    });
    render(<StoragePage />);

    const history = within(screen.getByRole('region', { name: 'Transcripts and app data' }));
    history.getByText('Saved versions');
    history.getByText('18 MB');
  });

  it('proposes the safe folders and removes nothing until the person clicks', () => {
    render(<StoragePage />);

    screen.getByRole('button', { name: /Remove 1 safe folder ·/ });
    expect(state.removeStorageFolders).not.toHaveBeenCalled();
    expect(state.keepStorageFolder).not.toHaveBeenCalled();
  });

  it('keeps a folder out of the safe list while a terminal is open in it, and closes the terminal on a click', () => {
    state.terminalTabs = {
      'session-1': [
        {
          id: 'terminal-1',
          owner: { kind: 'session', sessionId: 'session-1' },
          title: 'dev server',
          cwd: safeIdle.path,
          status: 'running',
          createdAt: NOW,
        },
      ],
    };
    render(<StoragePage />);

    expect(screen.queryByRole('button', { name: /Remove 1 safe folder/ })).toBeNull();
    const row = screen
      .getAllByTestId('storage-folder-row')
      .find((candidate) => candidate.getAttribute('data-status') === 'terminal-open');
    within(row!).getByText('A terminal is open here');
    expect(within(row!).queryByRole('checkbox')).toBeNull();

    fireEvent.click(within(row!).getByRole('button', { name: 'Close 1 terminal' }));
    const confirm = screen.getByRole('group', { name: /Close 1 terminal in this folder/ });
    within(confirm).getByText(/Stops dev server/);
    fireEvent.click(within(confirm).getByRole('button', { name: 'Close terminals' }));

    expect(state.closeTerminalTab).toHaveBeenCalledWith({
      owner: { kind: 'session', sessionId: 'session-1' },
      tabId: 'terminal-1',
    });
  });

  it('offers Undo on the removal notice and runs it once', () => {
    state.storageOutcome = {
      removed: 1,
      freedBytes: 1024,
      kept: [],
      restorable: [
        {
          path: safeIdle.path,
          repoRoot: safeIdle.repoRoot,
          branch: safeIdle.branch,
          origin: 'ledger',
          sessionId: null,
          mountId: null,
          revision: null,
        },
      ],
      undo: null,
      isUndoing: false,
    };
    render(<StoragePage />);

    screen.getByText(/Removed 1 folder/);
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));

    expect(state.undoStorageRemoval).toHaveBeenCalledTimes(1);
  });

  it('says what came back and what did not, and lets the person try again', () => {
    state.storageOutcome = {
      removed: 2,
      freedBytes: 1024,
      kept: [],
      restorable: [
        {
          path: safeIdle.path,
          repoRoot: safeIdle.repoRoot,
          branch: safeIdle.branch,
          origin: 'ledger',
          sessionId: null,
          mountId: null,
          revision: null,
        },
      ],
      undo: {
        restored: 1,
        failed: [{ path: safeIdle.path, message: 'a folder already exists there' }],
      },
      isUndoing: false,
    };
    render(<StoragePage />);

    screen.getByText('Restored 1 folder.');
    screen.getByText(/a folder already exists there/);
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(state.undoStorageRemoval).toHaveBeenCalledTimes(1);
  });

  it('puts Remove in the Worktrees header and the row menu in a hover cell', () => {
    render(<StoragePage />);

    const header = screen.getByRole('region', { name: 'Worktrees' });
    expect(within(header).getByRole('button', { name: /Remove 1 safe folder ·/ })).toBeDefined();
    const cells = document.querySelectorAll('[data-slot="worktree-row-actions"]');
    expect(cells.length).toBeGreaterThan(0);
  });

  describe('a worktree on a disk that is away', () => {
    const awayPath = '/Volumes/Fast/worktrees/ledger-core-1a2b/retry';
    const away = folder('retry', {
      path: awayPath,
      sizeBytes: null,
      facts: facts(awayPath, {
        lastCommitAt: null,
        reasons: ['place-away'],
        verdict: 'unavailable',
      }),
    });

    const askToForget = () => {
      fireEvent.click(screen.getByRole('button', { name: 'Forget worktree' }));
      return within(screen.getByRole('group', { name: 'Forget this worktree?' }));
    };

    it('offers to forget it in the row, says what stays, and does nothing on Cancel', () => {
      state.storageFolders = [away, safeIdle];
      state.forgetAwayFolder = vi.fn();
      render(<StoragePage />);
      screen.getByText("Folder isn't there now");

      const confirm = askToForget();
      confirm.getByText(
        'You can use goodboy/retry again, with all its commits. The files on its disk stay there.',
      );
      expect(screen.queryByRole('dialog')).toBeNull();
      fireEvent.click(confirm.getByRole('button', { name: 'Cancel' }));

      expect(state.forgetAwayFolder).not.toHaveBeenCalled();
      screen.getByRole('button', { name: 'Forget worktree' });
    });

    it('says why nothing was forgotten and takes a second try', async () => {
      state.storageFolders = [away];
      const forgetAwayFolder = vi
        .fn()
        .mockResolvedValueOnce({
          kind: 'kept',
          path: awayPath,
          reasons: ['commits-on-no-branch'],
          message: null,
        })
        .mockResolvedValueOnce({ kind: 'failed', path: awayPath, message: 'git said no' })
        .mockResolvedValueOnce({ kind: 'removed', path: awayPath, sizeBytes: 0, restore: null });
      state.forgetAwayFolder = forgetAwayFolder;
      render(<StoragePage />);
      const confirm = askToForget();
      const retry = () => fireEvent.click(confirm.getByRole('button', { name: 'Forget worktree' }));

      retry();
      await confirm.findByText(/^Nothing was forgotten: the folder has commits on no branch/);
      retry();
      await confirm.findByText('git said no');
      retry();
      await waitFor(() =>
        expect(screen.queryByRole('group', { name: 'Forget this worktree?' })).toBeNull(),
      );

      expect(forgetAwayFolder).toHaveBeenCalledTimes(3);
      expect(forgetAwayFolder).toHaveBeenLastCalledWith({ path: awayPath });
    });

    it('offers it for a folder in use too, and never for one that is there', () => {
      state.storageFolders = [{ ...away, origin: 'in-use', why: 'active-session' }, safeIdle];
      render(<StoragePage />);
      expect(screen.queryByRole('button', { name: 'Forget worktree' })).toBeNull();

      fireEvent.click(screen.getByText('In use'));

      askToForget().getByText(/The session stays, without this folder\./);
    });
  });

  it('bulk removes only clean idle folders and never offers the dirty or untracked ones', () => {
    render(<StoragePage />);

    fireEvent.click(screen.getByRole('button', { name: /Remove 1 safe folder/ }));

    expect(screen.queryByRole('checkbox', { name: 'Select goodboy/ledger-close' })).toBeNull();
    expect(screen.queryByRole('checkbox', { name: 'Select goodboy/fx-rates' })).toBeNull();
    expect(
      screen
        .getByRole('checkbox', { name: `Select ${safeIdle.branch}` })
        .getAttribute('aria-checked'),
    ).toBe('true');
    const confirm = screen.getByRole('group', { name: /Remove 1 folder/ });
    expect(
      within(confirm).getByText(/including 1 with commits that were never pushed/),
    ).toBeDefined();

    fireEvent.click(within(confirm).getByRole('button', { name: 'Remove' }));

    expect(state.removeStorageFolders).toHaveBeenCalledWith({
      paths: [safeIdle.path],
      mode: 'safe',
      isSkippingKept: true,
    });
  });

  it('removes a folder that was a project once only from its own row', () => {
    const former = folder('study-plan', {
      facts: facts('/repos/ledger-core/.goodboy/worktrees/study-plan', {
        reasons: ['used-by-removed-project'],
      }),
    });
    state.storageFolders = [former];
    render(<StoragePage />);

    expect(screen.queryByRole('button', { name: /safe folder/ })).toBeNull();
    expect(screen.queryByText(/safe to remove$/)).toBeNull();
    expect(screen.queryByRole('checkbox', { name: `Select ${former.branch}` })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
    fireEvent.click(screen.getByRole('menuitem', { name: /^Remove/ }));
    const dialog = screen.getByRole('dialog', { name: 'Remove this folder?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Remove' }));

    expect(state.removeStorageFolders).toHaveBeenCalledWith({ paths: [former.path], mode: 'safe' });
  });

  it('floats a selection bar from a row checkbox and confirms above it', () => {
    render(<StoragePage />);

    fireEvent.click(screen.getByRole('checkbox', { name: `Select ${safeIdle.branch}` }));

    const toolbar = screen.getByRole('toolbar', { name: '1 selected' });
    fireEvent.click(within(toolbar).getByRole('button', { name: 'Remove selected folders' }));
    const confirm = screen.getByRole('group', { name: /Remove 1 folder/ });
    expect(confirm.compareDocumentPosition(toolbar) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0);

    fireEvent.keyDown(window, { key: 'Escape', code: 'Escape' });
    expect(screen.queryByRole('group', { name: /Remove 1 folder/ })).toBeNull();
    fireEvent.keyDown(window, { key: 'Escape', code: 'Escape' });
    expect(screen.queryByRole('toolbar')).toBeNull();
    expect(state.removeStorageFolders).not.toHaveBeenCalled();
  });

  it('names the scope on the bulk buttons', () => {
    const { unmount } = render(<StoragePage />);
    expect(screen.getByRole('button', { name: /Remove 1 safe folder ·/ })).toBeDefined();
    expect(
      screen.getByRole('button', { name: /Delete 1 unused in all workspaces ·/ }),
    ).toBeDefined();
    unmount();

    Object.assign(state, {
      storageFocus: { filter: 'review', workspaceId: 'harborline' as WorkspaceId },
      storageScope: { kind: 'workspace', id: 'harborline' as WorkspaceId },
      workspaces: [{ id: 'harborline', name: 'Harborline' }],
    });
    render(<StoragePage />);
    fireEvent.click(screen.getByRole('button', { name: /Remove 1 safe folder ·/ }));
    expect(screen.getByRole('group', { name: /Remove 1 folder in Harborline/ })).toBeDefined();
  });

  it('asks in a popover before removing a dirty folder anyway and uses the confirmed mode', () => {
    render(<StoragePage />);
    const row = screen
      .getAllByTestId('storage-folder-row')
      .find((candidate) => candidate.getAttribute('data-status') === 'dirty');

    fireEvent.click(within(row!).getByRole('button', { name: 'More actions' }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Remove anyway/ }));

    const dialog = screen.getByRole('dialog', { name: /12 changed files will be lost/ });
    expect(row!.contains(dialog)).toBe(false);
    expect(dialog.closest('[data-dropdown-portal]')).not.toBeNull();
    const confirm = within(dialog).getByRole('group', { name: /12 changed files will be lost/ });
    expect(within(confirm).getByText(/src\/settle\/close.rs and 11 more/)).toBeDefined();
    fireEvent.click(within(confirm).getByRole('button', { name: 'Remove folder' }));

    expect(state.removeStorageFolders).toHaveBeenCalledWith({
      paths: [dirty.path],
      mode: 'confirmed',
    });
  });

  it('names the ignored files a confirmed removal deletes', () => {
    const ignored = folder('fx-sandbox', {
      facts: facts('/repos/ledger-core/.goodboy/worktrees/fx-sandbox', {
        ignoredFiles: 2,
        ignoredSample: '.env.local',
        reasons: ['ignored-files'],
        verdict: 'dirty',
      }),
    });
    Object.assign(state, { storageFolders: [ignored] });
    render(<StoragePage />);
    const row = screen.getByTestId('storage-folder-row');
    within(row).getByText('2 ignored files only here');

    fireEvent.click(within(row).getByRole('button', { name: 'More actions' }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Remove anyway/ }));

    const confirm = screen.getByRole('group', { name: /2 ignored files will be lost/ });
    within(confirm).getByText(/^\.env\.local and 1 more are ignored by git/);
    fireEvent.click(within(confirm).getByRole('button', { name: 'Remove folder' }));

    expect(state.removeStorageFolders).toHaveBeenCalledWith({
      paths: [ignored.path],
      mode: 'confirmed',
    });
  });

  it('has one Keep on the right click, and no lesson in the menu', () => {
    render(
      <ObjectMenuProvider>
        <StoragePage />
      </ObjectMenuProvider>,
    );
    const row = screen
      .getAllByTestId('storage-folder-row')
      .find((candidate) => candidate.getAttribute('data-status') === 'not-tracked');

    fireEvent.contextMenu(row!);
    expect(
      screen.getAllByRole('menuitem').filter((item) => item.textContent?.startsWith('Keep')),
    ).toHaveLength(1);
    expect(screen.queryByRole('menuitem', { name: 'What is a worktree?' })).toBeNull();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Keep worktree' }));

    expect(state.keepStorageFolder).toHaveBeenCalledWith({ path: untracked.path, days: null });
  });

  it('lists artifacts of deleted sessions and says why a row is not suggested', () => {
    render(<StoragePage />);

    const section = screen.getByRole('region', { name: 'Deleted sessions' });
    expect(within(section).getAllByTestId('storage-artifact-row')).toHaveLength(3);
    expect(within(section).getByText(/used recently, not suggested/)).toBeDefined();
    expect(within(section).getByText(/deleted under 30 days ago/)).toBeDefined();
  });

  it('bulk deletes only unused artifacts after a confirm', () => {
    render(<StoragePage />);
    const section = screen.getByRole('region', { name: 'Deleted sessions' });

    fireEvent.click(within(section).getByRole('button', { name: /Delete 1 unused/ }));
    const confirm = within(section).getByRole('group', { name: /Delete 1 artifact/ });
    fireEvent.click(within(confirm).getByRole('button', { name: 'Delete' }));

    expect(state.deleteStorageArtifacts).toHaveBeenCalledWith({
      ids: [unusedReport.id],
      isSkippingKept: true,
    });
  });

  it('asks in a popover before it prunes archived transcripts', async () => {
    render(<StoragePage />);
    const history = screen.getByRole('region', { name: 'Transcripts and app data' });

    fireEvent.click(within(history).getByRole('button', { name: 'Prune' }));
    const dialog = screen.getByRole('dialog', { name: 'Prune archived transcripts?' });
    expect(history.contains(dialog)).toBe(false);
    expect(state.pruneArchivedTranscripts).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Prune' }));

    await waitFor(() => expect(state.pruneArchivedTranscripts).toHaveBeenCalledOnce());
  });

  it('keeps an artifact for thirty days from its keep menu', () => {
    render(<StoragePage />);
    const row = screen.getAllByTestId('storage-artifact-row')[1];

    fireEvent.click(within(row!).getByRole('button', { name: 'Keep' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'For 30 days' }));

    expect(state.keepStorageArtifact).toHaveBeenCalledWith({ id: openedReport.id, days: 30 });
  });

  it('holds the artifact row while it keeps and reports a refused keep', async () => {
    let fail: (error: Error) => void = () => undefined;
    const keepStorageArtifact = vi.fn(
      () =>
        new Promise<undefined>((_resolve, reject) => {
          fail = reject;
        }),
    );
    state.keepStorageArtifact = keepStorageArtifact;
    render(<StoragePage />);
    const row = screen.getAllByTestId('storage-artifact-row')[1];

    fireEvent.click(within(row!).getByRole('button', { name: 'Keep' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'For 30 days' }));
    const keep = within(row!).getByRole('button', { name: 'Keep' });
    expect(keep.hasAttribute('disabled')).toBe(true);
    expect(within(row!).getByRole('button', { name: 'Delete' }).hasAttribute('disabled')).toBe(
      true,
    );

    fail(new Error('database is locked'));
    await waitFor(() => expect(keep.hasAttribute('disabled')).toBe(false));
    expect(keepStorageArtifact).toHaveBeenCalledOnce();
    expect(state.reportError).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Couldn't keep this artifact" }),
    );
  });

  it('asks in a popover before deleting one artifact with its copy and its record', () => {
    render(<StoragePage />);
    const row = screen.getAllByTestId('storage-artifact-row')[2];

    fireEvent.click(within(row!).getByRole('button', { name: 'Delete' }));
    const dialog = screen.getByRole('dialog', { name: /Delete this plan/ });
    expect(row!.contains(dialog)).toBe(false);
    const confirm = within(dialog).getByRole('group', { name: /Delete this plan/ });
    expect(within(confirm).getByText(/copy on disk and its record in Goodboy/)).toBeDefined();
    fireEvent.click(within(confirm).getByRole('button', { name: 'Delete' }));

    expect(state.deleteStorageArtifacts).toHaveBeenCalledWith({ ids: [freshPlan.id] });
  });

  it('drops a selected artifact that moved to Kept and deletes only what is still listed', () => {
    const view = render(<StoragePage />);
    const section = screen.getByRole('region', { name: 'Deleted sessions' });
    fireEvent.click(
      within(section).getByRole('checkbox', { name: `Select ${unusedReport.title}` }),
    );
    fireEvent.click(
      within(section).getByRole('checkbox', { name: `Select ${openedReport.title}` }),
    );

    state.storageArtifacts = [
      { ...unusedReport, keptAt: NOW, keptUntil: null },
      openedReport,
      freshPlan,
    ];
    view.rerender(<StoragePage />);

    screen.getByRole('toolbar', { name: '1 selected' });
    fireEvent.click(screen.getByRole('button', { name: 'Delete selected artifacts' }));
    const confirm = within(section).getByRole('group', { name: /Delete 1 artifact/ });
    fireEvent.click(within(confirm).getByRole('button', { name: 'Delete' }));

    expect(state.deleteStorageArtifacts).toHaveBeenCalledWith({
      ids: [openedReport.id],
      isSkippingKept: true,
    });
  });

  it('does not select an artifact again when it comes back to the review list', () => {
    const view = render(<StoragePage />);
    const section = screen.getByRole('region', { name: 'Deleted sessions' });
    fireEvent.click(
      within(section).getByRole('checkbox', { name: `Select ${unusedReport.title}` }),
    );
    state.storageArtifacts = [
      { ...unusedReport, keptAt: NOW, keptUntil: null },
      openedReport,
      freshPlan,
    ];
    view.rerender(<StoragePage />);

    state.storageArtifacts = [unusedReport, openedReport, freshPlan];
    view.rerender(<StoragePage />);

    expect(screen.queryByRole('toolbar', { name: /selected/ })).toBeNull();
  });

  it('drops a selected folder that was kept and removes only what is still listed', () => {
    const view = render(<StoragePage />);
    fireEvent.click(screen.getByRole('checkbox', { name: `Select ${safeIdle.branch}` }));
    fireEvent.click(screen.getByRole('checkbox', { name: `Select ${recent.branch}` }));

    state.storageFolders = [
      { ...safeIdle, keptAt: NOW, keptUntil: null },
      dirty,
      untracked,
      recent,
    ];
    view.rerender(<StoragePage />);

    const toolbar = screen.getByRole('toolbar', { name: '1 selected' });
    fireEvent.click(within(toolbar).getByRole('button', { name: 'Remove selected folders' }));
    const confirm = screen.getByRole('group', { name: /Remove 1 folder/ });
    fireEvent.click(within(confirm).getByRole('button', { name: 'Remove' }));

    expect(state.removeStorageFolders).toHaveBeenCalledWith({
      paths: [recent.path],
      mode: 'safe',
      isSkippingKept: true,
    });
  });

  describe('storage scope', () => {
    const northwindFolder = folder('northwind-cleanup', {
      repoRoot: '/repos/notify-relay',
      workspaceId: 'northwind' as WorkspaceId,
      sizeBytes: 2 * 1024 ** 3,
    });

    beforeEach(() => {
      Object.assign(state, {
        storageFolders: [safeIdle, dirty, untracked, recent, northwindFolder],
        storageRoots: [
          {
            repoRoot: '/repos/ledger-core',
            projectName: 'ledger-core',
            workspaceId: 'harborline',
            workspaceName: 'Harborline',
            isDisconnected: false,
          },
          {
            repoRoot: '/repos/notify-relay',
            projectName: 'notify-relay',
            workspaceId: 'northwind',
            workspaceName: 'Northwind',
            isDisconnected: false,
          },
        ],
        workspaces: [
          { id: 'harborline', name: 'Harborline' },
          { id: 'northwind', name: 'Northwind' },
        ],
      });
    });

    it('defaults to the current window workspace, hiding other workspaces folders', () => {
      Object.assign(state, {
        currentWorkspaceId: 'harborline',
        currentWorkspace: { id: 'harborline', name: 'Harborline' },
      });
      render(<StoragePage />);

      expect(screen.queryByText('goodboy/northwind-cleanup')).toBeNull();
    });

    it('defaults to all workspaces without a current window workspace', () => {
      render(<StoragePage />);

      expect(screen.getByText('goodboy/northwind-cleanup')).toBeDefined();
    });

    it('lists the branches right under Worktrees, and hides them for removed workspaces', () => {
      const { unmount } = render(<StoragePage />);

      const sections = Array.from(document.querySelectorAll('section[aria-label]')).map((node) =>
        node.getAttribute('aria-label'),
      );
      expect(sections.slice(0, 2)).toEqual(['Worktrees', 'Branch cleanup']);
      unmount();

      Object.assign(state, { storageScope: { kind: 'removed' } });
      render(<StoragePage />);

      expect(screen.queryByRole('region', { name: 'Branch cleanup' })).toBeNull();
    });

    it('reads the branches of the scope again with the sizes on Check again', () => {
      const ledger = aProject({
        workspaceId: safeIdle.workspaceId ?? undefined,
        name: 'ledger-core',
        kind: 'repo',
      });
      const relay = aProject({
        workspaceId: northwindFolder.workspaceId ?? undefined,
        name: 'notify-relay',
        kind: 'repo',
      });
      Object.assign(state, {
        projects: [ledger, relay],
        storageScope: { kind: 'workspace', id: 'harborline' },
      });
      render(<StorageHeaderActions />);

      fireEvent.click(screen.getByRole('button', { name: 'Check again' }));

      expect(state.loadStorage).toHaveBeenCalledWith({ isForced: true });
      expect(state.loadProjectBranches).toHaveBeenCalledWith({ projectIds: [ledger.id] });
    });
  });
});
