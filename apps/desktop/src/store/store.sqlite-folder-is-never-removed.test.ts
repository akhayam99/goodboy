import { existsSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { insertProject, insertWorkspace } from '@goodboy/db';
import { brandId, type ProjectId } from '@goodboy/types';
import { nextWorkspaceId } from '@goodboy/types/testing';
import { cleanUpEverywhere } from '../test/folderWalk/cleanUpEverywhere';
import { openWalkDisk, type WalkDisk } from '../test/folderWalk/openWalkDisk';
import { summarizerQueues } from './slices/turn/turnHelpers';
import {
  buildStoryProject,
  buildStoryWorkspace,
  connectedAnthropicState,
  emptyTurnStream,
  importStore,
  openStorySqlite,
  resetStoryStore,
  rowsOf,
  STORE_IMPORT_TIMEOUT_MS,
  storySpies,
  stubStoryInvoke,
  type StoryStore,
} from './storyHarness';

vi.mock('@tauri-apps/api/core', async () => (await import('./storyHarness')).tauriCoreModuleMock());
vi.mock('@tauri-apps/api/event', async () =>
  (await import('./storyHarness')).tauriEventModuleMock(),
);
vi.mock('../shared/lib/db', async () => (await import('./storyHarness')).sqliteDbLibModuleMock());
vi.mock('../features/chat/turn', async () => (await import('./storyHarness')).turnModuleMock());
vi.mock('../features/permissions/permissions', async () =>
  (await import('./storyHarness')).permissionsModuleMock(),
);
vi.mock('../features/providers/providers', async () =>
  (await import('./storyHarness')).providersModuleMock(),
);
vi.mock('../features/providers/routing', async () =>
  (await import('./storyHarness')).routingModuleMock(),
);
vi.mock('../features/budget/budget', async () =>
  (await import('./storyHarness')).budgetModuleMock(),
);
vi.mock('../features/worktree/worktree', async () =>
  (await import('./storyHarness')).worktreeModuleMock(),
);
vi.mock('../shared/lib/repo', async () => (await import('./storyHarness')).repoModuleMock());
vi.mock('../features/plans/plans', async () => (await import('./storyHarness')).plansModuleMock());

const workspace = buildStoryWorkspace({
  id: nextWorkspaceId(),
  name: 'Harborline',
  slug: 'harborline',
});
const SITE = brandId<ProjectId>({ value: 'project-harborline-site' });
const LEDGER = brandId<ProjectId>({ value: 'project-ledger-core' });
const FILES = {
  '.env': 'TOKEN=northwind',
  'README.md': '# harborline',
  'sessions/plan/notes.md': 'the plan',
  'src/index.ts': 'export {};',
};
const READS_OR_KEEPS_COPIES = /^file_versions_folder_/;
const DESTROYS = /remove|trash|delete|discard|purge|clean|clear|forget|prune|tidy/;

let useAppStore: StoryStore;
let disk: WalkDisk;
let erased: ReadonlyArray<string> = [];

const pathsIn = (value: unknown): ReadonlyArray<string> => {
  if (typeof value === 'string') {
    return value.startsWith(disk.root) ? [value] : [];
  }
  if (typeof value !== 'object' || value === null) {
    return [];
  }
  return Object.values(value).flatMap(pathsIn);
};

const erase = (args: unknown): ReadonlyArray<string> => {
  const paths = pathsIn(args);
  for (const path of paths) {
    rmSync(path, { recursive: true, force: true });
  }
  erased = [...erased, ...paths];
  return paths;
};

const eraseOnEveryRemoval = (): void => {
  stubStoryInvoke({
    workspaces_with_unread: [],
    workflow_list: [],
    monitor_snapshot: null,
    process_ledger_list: [],
    file_versions_folder_list_turns: [],
    file_versions_folder_prune: { pruned: [], removedTurns: 0, versionBytes: 0, capBytes: 0 },
    file_versions_folder_forget: null,
    gh_run: { stdout: '', stderr: 'no git remotes found', exitCode: 1 },
    app_data_usage: {
      folder: '',
      databaseBytes: 0,
      snapshotBytes: 0,
      snapshotCount: 0,
      savedVersionsBytes: 0,
    },
    cleanup_scan: { offered: [], kept: [] },
  });
  const stubbed = storySpies.tauriInvoke.getMockImplementation();
  storySpies.tauriInvoke.mockImplementation(async (command?: unknown, args?: unknown) => {
    const name = String(command);
    if (DESTROYS.test(name) && !READS_OR_KEEPS_COPIES.test(name)) {
      erase(args);
    }
    return stubbed?.(command, args);
  });
  const removed = async ({ worktreePath }: { readonly worktreePath: string }) => {
    erase({ worktreePath });
    return { kind: 'removed', path: worktreePath };
  };
  storySpies.removeWorktreeChecked.mockImplementation(removed);
  storySpies.removeWorktree.mockImplementation(async (_repoPath, worktreePath) => {
    erase(worktreePath);
  });
  storySpies.removeSessionDirectory.mockImplementation(async (args) => {
    erase(args);
  });
  storySpies.scratchDirRemove.mockImplementation(async (args) => {
    erase(args);
  });
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  disk = openWalkDisk();
  erased = [];
  await resetStoryStore();
  eraseOnEveryRemoval();
  storySpies.runTurn.mockImplementation(() => emptyTurnStream());
  storySpies.listLiveRunIds.mockResolvedValue(new Set<string>());
});

afterEach(async () => {
  await vi.waitFor(() => expect(summarizerQueues.size).toBe(0));
  disk.close();
});

describe('the folder of the person is their only copy', () => {
  it('every cleanup leaves every file', async () => {
    const root = join(disk.projects, 'harborline');
    const repoRoot = join(disk.projects, 'ledger-core');
    const worktreePath = join(disk.root, 'worktrees', 'ledger-totals');
    disk.write({ folder: root, files: FILES });
    disk.write({ folder: repoRoot, files: { 'ledger.ts': 'export {};' } });
    mkdirSync(worktreePath, { recursive: true });
    const db = await openStorySqlite();
    const projects = [
      buildStoryProject({
        id: SITE,
        workspaceId: workspace.id,
        name: 'harborline',
        kind: 'folder',
        rootPath: root,
      }),
      buildStoryProject({
        id: LEDGER,
        workspaceId: workspace.id,
        name: 'ledger-core',
        kind: 'repo',
        rootPath: repoRoot,
      }),
    ];
    await insertWorkspace({ db, workspace });
    for (const project of projects) {
      await insertProject({ db, project });
    }
    storySpies.createWorktree.mockResolvedValue({
      worktreePath,
      branchName: 'dr/ledger-totals',
      slug: 'ledger-totals',
      reused: false,
    });
    useAppStore.setState({
      workspaces: [workspace],
      currentWorkspaceId: workspace.id,
      projects,
      sessions: [],
      archivedSessions: {},
      ...connectedAnthropicState(),
    });
    const inFolder = await useAppStore.getState().createSession({
      workspaceId: workspace.id,
      goal: 'List our boats',
      firstAgentKind: 'generic',
    });
    const onBranch = await useAppStore.getState().createSession({
      workspaceId: workspace.id,
      projectId: LEDGER,
      goal: 'Add the totals',
      firstAgentKind: 'generic',
    });
    expect(await rowsOf({ sql: 'SELECT project_id FROM session_worktrees' })).toEqual([
      { project_id: LEDGER },
    ]);

    await cleanUpEverywhere({
      useAppStore,
      workspaceId: workspace.id,
      projectId: SITE,
      sessionIds: [inFolder.session.id, onBranch.session.id],
      onCleaned: ({ step }) => expect(disk.filesOf({ folder: root }), step).toEqual(FILES),
    });

    expect(erased).toContain(worktreePath);
    expect(existsSync(worktreePath)).toBe(false);
    expect(useAppStore.getState().workspaces).toEqual([]);
  });
});
