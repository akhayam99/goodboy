// @vitest-environment node

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).sqliteDbLibModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  archiveSession,
  insertProject,
  insertSession,
  insertSessionMount,
  insertWorkspace,
  listSessionMounts,
  listWorktreeLedger,
  recordOrphanWorktrees,
} from '@goodboy/db';
import {
  brandId,
  type MountId,
  type ProjectId,
  type SessionId,
  type WorkspaceId,
  type WorktreeRemovalResult,
} from '@goodboy/types';
import { aSession, TEST_NOW } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  buildStoryProject,
  buildStoryWorkspace,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  stubStoryInvoke,
  type StoryStore,
} from '../../storyHarness';

const WORKSPACE_ID = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const PROJECT_ID = brandId<ProjectId>({ value: 'project-ledger-core' });
const SESSION_ID = brandId<SessionId>({ value: 'session-totals' });
const MOUNT_ID = brandId<MountId>({ value: 'mount-totals' });
const ROOT = '/repo/ledger-core';
const PLACE = '/Volumes/Fast/worktrees/ledger-core-1a2b';
const MOUNTED = `${PLACE}/ak-totals`;
const ORPHAN = `${PLACE}/ak-rates`;

const calls: Array<unknown> = [];

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

type AnswerParams = {
  readonly answer: () => WorktreeRemovalResult;
};

const stub = ({ answer }: AnswerParams) =>
  stubStoryInvoke({
    worktree_orphans: () => [],
    worktree_directory_size: () => ({
      path: MOUNTED,
      sizeBytes: null,
      isPartial: true,
      exists: true,
    }),
    disk_free: () => ({ freeBytes: 1, totalBytes: 2 }),
    app_data_usage: () => ({
      folder: '',
      databaseBytes: 0,
      snapshotBytes: 0,
      snapshotCount: 0,
      savedVersionsBytes: 0,
    }),
    worktree_folder_facts: () =>
      [MOUNTED, ORPHAN].map((path) => ({
        path,
        exists: true,
        isRegistered: false,
        branch: null,
        lastCommitAt: null,
        localOnlyCommits: 0,
        changedFiles: 0,
        changedSample: null,
        ignoredFiles: 0,
        ignoredSample: null,
        reasons: ['place-away'],
        verdict: 'unavailable',
      })),
    worktree_folder_remove: (args: unknown) => {
      calls.push(args);
      return answer();
    },
  });

const forgotten = (): WorktreeRemovalResult => ({ kind: 'missing', path: MOUNTED });

const pathsInStorage = () =>
  [...useAppStore.getState().storageFolders.map((folder) => folder.path)].sort();

const mountNow = async () =>
  (await listSessionMounts({ db: storySqlite(), sessionId: SESSION_ID }))[0];

beforeEach(async () => {
  await resetStoryStore();
  calls.length = 0;
  const db = await openStorySqlite();
  const workspace = buildStoryWorkspace({ id: WORKSPACE_ID, name: 'Harborline' });
  const project = buildStoryProject({
    id: PROJECT_ID,
    workspaceId: WORKSPACE_ID,
    name: 'ledger-core',
    kind: 'repo',
    rootPath: ROOT,
  });
  const session = aSession({ id: SESSION_ID, workspaceId: WORKSPACE_ID });
  await insertWorkspace({ db, workspace });
  await insertProject({ db, project });
  await insertSession(db, session);
  await insertSessionMount({
    db,
    mount: {
      id: MOUNT_ID,
      sessionId: SESSION_ID,
      projectId: PROJECT_ID,
      worktreePath: MOUNTED,
      lastWorktreePath: MOUNTED,
      branch: 'ak/totals',
      baseBranch: 'main',
      parallelIndex: 0,
      mountName: 'ledger-core',
      repoSlug: null,
      isAttached: true,
      diskState: 'present',
      revision: 0,
      createdAt: TEST_NOW,
      updatedAt: TEST_NOW,
    },
  });
  await recordOrphanWorktrees({
    db,
    seenAt: TEST_NOW,
    orphans: [MOUNTED, ORPHAN].map((worktreePath) => ({
      repoRoot: ROOT,
      worktreePath,
      branch: worktreePath === ORPHAN ? 'ak/rates' : 'ak/totals',
      workspaceId: WORKSPACE_ID,
      projectId: PROJECT_ID,
      sizeBytes: null,
    })),
  });
  stub({ answer: forgotten });
  useAppStore.setState({
    sessions: [session],
    projects: [project],
    workspaces: [workspace],
    refreshMonitorSnapshot: async () => undefined,
    monitorSnapshot: { listeners: [], processes: [], takenAt: 1, isPlatformSupported: true },
    monitorError: null,
  });
  await useAppStore.getState().loadStorage({ shouldMeasureAll: false });
  expect(pathsInStorage()).toEqual([ORPHAN, MOUNTED]);
});

describe('forgetting a worktree whose disk is away', () => {
  it('clears the row nobody owns and leaves the others', async () => {
    const outcome = await useAppStore.getState().forgetAwayFolder({ path: ORPHAN });

    expect(outcome.kind).toBe('removed');
    expect(calls).toEqual([{ repoPath: ROOT, path: ORPHAN, isForgetting: true }]);
    expect(pathsInStorage()).toEqual([MOUNTED]);
    expect((await mountNow())?.worktreePath).toBe(MOUNTED);
    expect(useAppStore.getState().storageOutcome).toBeNull();
  });

  it('frees the session of its folder and leaves no second row behind', async () => {
    await useAppStore.getState().forgetAwayFolder({ path: MOUNTED });

    expect(await mountNow()).toMatchObject({
      worktreePath: null,
      isAttached: false,
      diskState: 'missing',
      branch: 'ak/totals',
    });
    expect(useAppStore.getState().sessionWorktrees[SESSION_ID]).toEqual([]);
    expect(pathsInStorage()).toEqual([ORPHAN]);
    const ledger = await listWorktreeLedger({ db: storySqlite() });
    expect(ledger.map((entry) => entry.worktreePath)).toEqual([ORPHAN]);
  });

  it('does the same for an archived session', async () => {
    await archiveSession(storySqlite(), SESSION_ID);
    await useAppStore.getState().loadStorage({ shouldMeasureAll: false });

    await useAppStore.getState().forgetAwayFolder({ path: MOUNTED });

    expect((await mountNow())?.worktreePath).toBeNull();
    expect(pathsInStorage()).toEqual([ORPHAN]);
  });

  it('keeps every row when git refuses, and works on the next try', async () => {
    stub({
      answer: () => {
        throw { kind: 'git', message: 'git failed: no' };
      },
    });
    const refused = await useAppStore.getState().forgetAwayFolder({ path: MOUNTED });

    expect(refused.kind).toBe('failed');
    expect((await mountNow())?.worktreePath).toBe(MOUNTED);
    expect(pathsInStorage()).toEqual([ORPHAN, MOUNTED]);

    stub({ answer: forgotten });
    const again = await useAppStore.getState().forgetAwayFolder({ path: MOUNTED });

    expect(again.kind).toBe('removed');
    expect(pathsInStorage()).toEqual([ORPHAN]);
  });

  it('keeps the row and gives the reason when the worktree must stay', async () => {
    stub({
      answer: () => ({ kind: 'kept', path: ORPHAN, reasons: ['commits-on-no-branch'] }),
    });

    const kept = await useAppStore.getState().forgetAwayFolder({ path: ORPHAN });

    expect(kept).toMatchObject({ kind: 'kept', reasons: ['commits-on-no-branch'] });
    expect(pathsInStorage()).toEqual([ORPHAN, MOUNTED]);
  });

  it('leaves a session that changed after the list was read', async () => {
    useAppStore.setState((state) => ({
      storageFolders: state.storageFolders.map((folder) =>
        folder.path === MOUNTED ? { ...folder, revision: 7 } : folder,
      ),
    }));

    const kept = await useAppStore.getState().forgetAwayFolder({ path: MOUNTED });

    expect(kept).toMatchObject({ kind: 'kept', message: expect.stringContaining('Try again') });
    expect((await mountNow())?.worktreePath).toBe(MOUNTED);
    const again = await useAppStore.getState().forgetAwayFolder({ path: MOUNTED });
    expect(again.kind).toBe('removed');
  });
});
