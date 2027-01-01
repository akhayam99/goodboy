// @vitest-environment node

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../storyHarness')).sqliteDbLibModuleMock(),
);
const disk: { branches: Record<string, string>; remote: string | Error } = vi.hoisted(() => ({
  branches: {},
  remote: '',
}));
vi.mock('../../../../features/worktree/worktree', async () => ({
  ...(await import('../../../storyHarness')).worktreeModuleMock(),
  worktreeBranch: async ({ worktreePath }: { worktreePath: string }) =>
    disk.branches[worktreePath] ?? null,
  worktreeRemoteHead: async () => {
    if (disk.remote instanceof Error) {
      throw disk.remote;
    }
    return disk.remote;
  },
  worktreeBranchHolder: async () => null,
}));

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  insertProject,
  insertSession,
  insertSessionMount,
  insertWorkspace,
  listSessionMounts,
} from '@goodboy/db';
import { buildMountsLine, type PickableMount } from '@goodboy/core/auto';
import type { IsoDateTime, MountId, ProjectId, SessionId, WorkspaceId } from '@goodboy/types';
import { aSession, TEST_NOW } from '@goodboy/types/testing';
import { brandedId } from '../../../../features/history/testing/brandedId';
import {
  STORE_IMPORT_TIMEOUT_MS,
  buildStoryProject,
  buildStoryWorkspace,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySpies,
  storySqlite,
  stubStoryInvoke,
  type StoryStore,
} from '../../../storyHarness';
import { diskBranchOf } from '../mount/diskBranchOf';
import type { BranchMergeState } from '../../../../features/worktree/worktree';
import { performAreaAction } from './performAreaAction';

const NOW: IsoDateTime = TEST_NOW;
const WORKSPACE_ID = brandedId<WorkspaceId>({ value: 'workspace-harborline' });
const API_PROJECT = brandedId<ProjectId>({ value: 'project-payments-api' });
const WEB_PROJECT = brandedId<ProjectId>({ value: 'project-web-app' });
const SESSION_ID = brandedId<SessionId>({ value: 'session-drop-backend' });
const API_MOUNT = brandedId<MountId>({ value: 'mount-payments-api' });
const WEB_MOUNT = brandedId<MountId>({ value: 'mount-web-app' });
const API_TREE = '/repo/payments-api/.goodboy/worktrees/refunds';
const WEB_TREE = '/repo/web-app/.goodboy/worktrees/loading';
const BACKEND_SHA = 'bbbbbbb1';

const heads: Record<string, string> = { 'hl/refunds-total': BACKEND_SHA, main: BACKEND_SHA };

let runBranchState: BranchMergeState | null = { kind: 'no-own-commits' };

const calls: Array<{ command: string; args: unknown }> = [];

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

type MountSeedParams = {
  readonly id: MountId;
  readonly projectId: ProjectId;
  readonly name: string;
  readonly path: string;
  readonly branch: string;
};

const seedMount = async ({ id, projectId, name, path, branch }: MountSeedParams) => {
  await insertSessionMount({
    db: storySqlite(),
    mount: {
      id,
      sessionId: SESSION_ID,
      projectId,
      worktreePath: path,
      lastWorktreePath: path,
      branch,
      baseBranch: 'main',
      parallelIndex: 0,
      mountName: name,
      repoSlug: null,
      isAttached: true,
      diskState: 'present',
      revision: 0,
      branchOrigin: 'created',
      createdAt: NOW,
      updatedAt: NOW,
    },
  });
};

const storedBranches = async () =>
  (await listSessionMounts({ db: storySqlite(), sessionId: SESSION_ID })).map((row) => ({
    name: row.mountName,
    branch: row.branch,
    isAttached: row.isAttached,
  }));

const commandsCalled = () => calls.map((call) => call.command);

const pickableMounts = async (): Promise<ReadonlyArray<PickableMount>> =>
  Promise.all(
    (await useAppStore.getState().loadSessionMounts({ sessionId: SESSION_ID })).map(
      async (view) => ({
        id: view.id,
        mountName: view.mountName,
        branch:
          (await diskBranchOf({
            view,
            readBranch: async ({ worktreePath }) => disk.branches[worktreePath] ?? null,
          })) ?? view.branch,
        projectId: view.projectId,
        worktreePath: view.worktreePath,
        revision: view.revision,
        isAttached: view.isAttached,
        diskState: view.diskState,
      }),
    ),
  );

beforeEach(async () => {
  await resetStoryStore();
  calls.length = 0;
  disk.branches = { [API_TREE]: 'hl/refunds-total', [WEB_TREE]: 'hl/loading-race' };
  disk.remote = '';
  heads['hl/refunds-total'] = BACKEND_SHA;
  heads['main'] = BACKEND_SHA;
  runBranchState = { kind: 'no-own-commits' };
  const db = await openStorySqlite();
  const workspace = buildStoryWorkspace({ id: WORKSPACE_ID, name: 'Harborline' });
  const api = buildStoryProject({
    id: API_PROJECT,
    workspaceId: WORKSPACE_ID,
    name: 'payments-api',
    kind: 'repo',
    rootPath: '/repo/payments-api',
  });
  const web = buildStoryProject({
    id: WEB_PROJECT,
    workspaceId: WORKSPACE_ID,
    name: 'web-app',
    kind: 'repo',
    rootPath: '/repo/web-app',
  });
  const session = aSession({ id: SESSION_ID, workspaceId: WORKSPACE_ID });
  await insertWorkspace({ db, workspace });
  await insertProject({ db, project: api });
  await insertProject({ db, project: web });
  await insertSession(db, session);
  await seedMount({
    id: API_MOUNT,
    projectId: API_PROJECT,
    name: 'payments-api',
    path: API_TREE,
    branch: 'hl/refunds-total',
  });
  await seedMount({
    id: WEB_MOUNT,
    projectId: WEB_PROJECT,
    name: 'web-app',
    path: WEB_TREE,
    branch: 'hl/loading-race',
  });
  const record =
    (command: string, result: unknown) =>
    (args: unknown): unknown => {
      calls.push({ command, args });
      return result;
    };
  stubStoryInvoke({
    detect_editors: () => [],
    gh_run: () => '[]',
    branch_rename_checked: record('branch_rename_checked', null),
    branch_head_sha: (args: { branch: string }) => {
      calls.push({ command: 'branch_head_sha', args });
      return heads[args.branch] ?? null;
    },
    project_branches: () => ({
      userEmail: null,
      branches:
        runBranchState === null
          ? []
          : [
              {
                name: 'hl/refunds-total',
                sha: heads['hl/refunds-total'],
                authorEmail: null,
                lastCommitAt: null,
                location: 'local-only',
                mergeState: runBranchState,
                isSafeToDelete: runBranchState.kind === 'no-own-commits',
                behind: null,
              },
            ],
    }),
    branch_restore: record('branch_restore', { pushedToOrigin: false, originError: null }),
    branch_delete_checked: record('branch_delete_checked', {
      keepRef: 'refs/goodboy/keep/hl-refunds-total',
      deletedOnOrigin: false,
      originError: null,
    }),
  });
  useAppStore.setState({
    sessions: [session],
    projects: [api, web],
    workspaces: [workspace],
    loadPrSeries: async () => [],
    loadMountCleanupProposals: async () => [],
  });
  await useAppStore.getState().loadSessionMounts({ sessionId: SESSION_ID });
});

const getState = () => useAppStore.getState();

describe('a branch rename the Lead or the git job asks for', () => {
  it('renames the branch on disk, stores the new name and shows it in MOUNTS', async () => {
    const outcome = await performAreaAction({
      getState,
      sessionId: SESSION_ID,
      workMountId: WEB_MOUNT,
      action: { kind: 'renameBranch', from: 'hl/loading-race', to: 'fix/loading-race' },
    });
    disk.branches[WEB_TREE] = 'fix/loading-race';

    expect(outcome).toEqual({
      kind: 'done',
      line: 'Renamed the branch hl/loading-race to fix/loading-race in web-app',
    });
    expect(calls).toEqual([
      {
        command: 'branch_rename_checked',
        args: {
          args: { repoRoot: '/repo/web-app', from: 'hl/loading-race', to: 'fix/loading-race' },
        },
      },
    ]);
    expect(await storedBranches()).toContainEqual(
      expect.objectContaining({ name: 'web-app', branch: 'fix/loading-race' }),
    );
    const line = buildMountsLine({ mounts: await pickableMounts() });
    expect(line).toContain('web-app, branch fix/loading-race');
    expect(line).not.toContain('hl/loading-race');
  });

  it('keeps the old name and says why when git refuses the rename', async () => {
    stubStoryInvoke({
      detect_editors: () => [],
      gh_run: () => '[]',
      branch_rename_checked: () => {
        throw { kind: 'branch-exists', message: 'a branch with that name already exists' };
      },
    });

    const outcome = await performAreaAction({
      getState,
      sessionId: SESSION_ID,
      workMountId: WEB_MOUNT,
      action: { kind: 'renameBranch', from: 'hl/loading-race', to: 'hl/refunds-total' },
    });

    expect(outcome.kind).toBe('failed');
    expect(outcome.line).toContain(
      'Could not rename the branch hl/loading-race to hl/refunds-total',
    );
    expect(await storedBranches()).toContainEqual(
      expect.objectContaining({ name: 'web-app', branch: 'hl/loading-race' }),
    );
  });

  it('finds the area by the branch the disk holds when the stored name is stale', async () => {
    disk.branches[WEB_TREE] = 'hl/loading-fix';

    const outcome = await performAreaAction({
      getState,
      sessionId: SESSION_ID,
      workMountId: WEB_MOUNT,
      action: { kind: 'renameBranch', from: 'hl/loading-fix', to: 'fix/loading-race' },
    });

    expect(outcome.kind).toBe('done');
    expect(commandsCalled()).toEqual(['branch_rename_checked']);
  });

  it('fails when no area is on that branch', async () => {
    const outcome = await performAreaAction({
      getState,
      sessionId: SESSION_ID,
      workMountId: WEB_MOUNT,
      action: { kind: 'renameBranch', from: 'hl/nothing', to: 'fix/nothing' },
    });

    expect(outcome).toEqual({
      kind: 'failed',
      line: 'Could not rename the branch hl/nothing to fix/nothing: no area is on a branch called hl/nothing',
    });
    expect(calls).toEqual([]);
  });
});

describe('one branch name in two projects', () => {
  const FROM = 'hl/loading-race';
  const TO = 'fix/loading-race';

  const share = async (): Promise<void> => {
    await storySqlite().execute('UPDATE session_worktrees SET branch = ? WHERE id = ?', [
      FROM,
      API_MOUNT,
    ]);
    disk.branches[API_TREE] = FROM;
    await getState().loadSessionMounts({ sessionId: SESSION_ID });
  };

  type RenameParams = { readonly mount?: string; readonly workMountId: string };

  const rename = ({ mount, workMountId }: RenameParams) =>
    performAreaAction({
      getState,
      sessionId: SESSION_ID,
      workMountId,
      action: {
        kind: 'renameBranch',
        from: FROM,
        to: TO,
        ...(mount === undefined ? {} : { mount }),
      },
    });

  const renamedRoots = () =>
    calls
      .filter((call) => call.command === 'branch_rename_checked')
      .map((call) => call.args)
      .map((args) => JSON.stringify(args).match(/"repoRoot":"([^"]+)"/)?.[1]);

  it('renames in the area the action names, wherever the agent works', async () => {
    await share();

    const outcome = await rename({ mount: 'web-app', workMountId: API_MOUNT });

    expect(outcome.line).toBe(`Renamed the branch ${FROM} to ${TO} in web-app`);
    expect(renamedRoots()).toEqual(['/repo/web-app']);
    expect(await storedBranches()).toContainEqual(
      expect.objectContaining({ name: 'payments-api', branch: FROM }),
    );
  });

  it('takes the area the agent works in when an older action names none', async () => {
    await share();

    const outcome = await rename({ workMountId: WEB_MOUNT });

    expect(outcome.kind).toBe('done');
    expect(renamedRoots()).toEqual(['/repo/web-app']);
  });

  it('renames both, one after the other, also when none is named', async () => {
    await share();

    await rename({ workMountId: WEB_MOUNT });
    disk.branches[WEB_TREE] = TO;
    const second = await rename({ workMountId: WEB_MOUNT });

    expect(second.kind).toBe('done');
    expect(renamedRoots()).toEqual(['/repo/web-app', '/repo/payments-api']);
  });

  it('asks which one when nothing tells, and renames nothing', async () => {
    await share();

    const outcome = await rename({ workMountId: 'mount-elsewhere' });

    expect(outcome).toEqual({
      kind: 'failed',
      line: `Could not rename the branch ${FROM} to ${TO}: more than one area is on ${FROM}. Name one by its id: ${API_MOUNT} (payments-api), ${WEB_MOUNT} (web-app)`,
    });
    expect(renamedRoots()).toEqual([]);
  });

  it('never moves on to another area when the named one is on another branch', async () => {
    const outcome = await rename({ mount: 'payments-api', workMountId: WEB_MOUNT });

    expect(outcome.line).toContain(`payments-api is not on a branch called ${FROM}`);
    expect(renamedRoots()).toEqual([]);
  });

  it('says it is done when a named rename comes twice', async () => {
    await rename({ mount: 'web-app', workMountId: WEB_MOUNT });
    disk.branches[WEB_TREE] = TO;

    const again = await rename({ mount: 'web-app', workMountId: WEB_MOUNT });

    expect(again).toEqual({ kind: 'already', line: `Already on ${TO}: web-app` });
    expect(renamedRoots()).toHaveLength(1);
  });
});

describe('dropping an area', () => {
  it('asks which one when two areas have the same name, and removes nothing', async () => {
    await storySqlite().execute('UPDATE session_worktrees SET mount_name = ? WHERE id = ?', [
      'web-app',
      API_MOUNT,
    ]);

    const outcome = await performAreaAction({
      getState,
      sessionId: SESSION_ID,
      workMountId: WEB_MOUNT,
      action: { kind: 'dropArea', mount: 'web-app' },
    });

    expect(outcome.kind).toBe('failed');
    expect(outcome.line).toContain('more than one area has that name');
    expect(storySpies.removeWorktreeChecked).not.toHaveBeenCalled();
  });

  it('unmounts it, removes the folder and deletes an empty run branch with its restore handle', async () => {
    const outcome = await performAreaAction({
      getState,
      sessionId: SESSION_ID,
      workMountId: WEB_MOUNT,
      action: { kind: 'dropArea', mount: 'payments-api' },
    });

    expect(outcome).toEqual({
      kind: 'done',
      line: 'Dropped payments-api: unmounted, removed its folder and deleted its empty branch hl/refunds-total, listed under deleted branches',
    });
    expect(storySpies.removeWorktreeChecked).toHaveBeenCalledWith(
      expect.objectContaining({ worktreePath: API_TREE }),
    );
    expect(calls.find((call) => call.command === 'branch_delete_checked')?.args).toEqual({
      args: {
        repoRoot: '/repo/payments-api',
        branch: 'hl/refunds-total',
        expectedSha: BACKEND_SHA,
        alsoOrigin: false,
        workspaceId: WORKSPACE_ID,
        projectId: API_PROJECT,
      },
    });
    const line = buildMountsLine({ mounts: await pickableMounts() });
    expect(line).toContain('web-app');
    expect(line).not.toContain('payments-api');
    expect(getState().deletedBranches[WORKSPACE_ID]).toEqual([
      expect.objectContaining({
        branch: 'hl/refunds-total',
        sha: BACKEND_SHA,
        keepRef: 'refs/goodboy/keep/hl-refunds-total',
        sessionId: SESSION_ID,
        restoredAt: null,
      }),
    ]);
  });

  it('drops it and keeps its folder and branch when a project uses the folder', async () => {
    const kept = { kind: 'kept', path: API_TREE, reasons: ['used-by-project'] };
    storySpies.removeWorktreeChecked.mockResolvedValueOnce(kept);

    const outcome = await performAreaAction({
      getState,
      sessionId: SESSION_ID,
      workMountId: WEB_MOUNT,
      action: { kind: 'dropArea', mount: 'payments-api' },
    });

    expect(outcome).toEqual({
      kind: 'done',
      line: 'Dropped payments-api: unmounted, kept its folder because a project uses it, and kept branch hl/refunds-total',
    });
    expect(commandsCalled()).not.toContain('branch_delete_checked');
    expect(await storedBranches()).toContainEqual(
      expect.objectContaining({ name: 'payments-api', isAttached: false }),
    );
    expect(buildMountsLine({ mounts: await pickableMounts() })).not.toContain('payments-api');
  });

  it('restores the deleted empty branch through the normal restore', async () => {
    await performAreaAction({
      getState,
      sessionId: SESSION_ID,
      workMountId: WEB_MOUNT,
      action: { kind: 'dropArea', mount: 'payments-api' },
    });
    const entry = getState().deletedBranches[WORKSPACE_ID]?.[0];

    await getState().restoreDeletedBranch({ id: entry?.id ?? '' });

    expect(calls.find((call) => call.command === 'branch_restore')?.args).toEqual({
      args: expect.objectContaining({
        repoRoot: '/repo/payments-api',
        branch: 'hl/refunds-total',
        sha: BACKEND_SHA,
        keepRef: 'refs/goodboy/keep/hl-refunds-total',
      }),
    });
  });

  it('keeps a run branch that holds commits on no remote and says so', async () => {
    heads['hl/refunds-total'] = 'ddddddd3';
    runBranchState = { kind: 'not-merged', ahead: 2 };

    const outcome = await performAreaAction({
      getState,
      sessionId: SESSION_ID,
      workMountId: WEB_MOUNT,
      action: { kind: 'dropArea', mount: 'payments-api' },
    });

    expect(outcome).toEqual({
      kind: 'done',
      line: 'Dropped payments-api: unmounted and removed its folder, kept branch hl/refunds-total because it has commits that are on no remote',
    });
    expect(commandsCalled()).not.toContain('branch_delete_checked');
    expect(getState().deletedBranches[WORKSPACE_ID] ?? []).toEqual([]);
  });

  it('deletes an empty branch even when the local main is behind origin', async () => {
    heads['main'] = 'aaaaaaa0';

    const outcome = await performAreaAction({
      getState,
      sessionId: SESSION_ID,
      workMountId: WEB_MOUNT,
      action: { kind: 'dropArea', mount: 'payments-api' },
    });

    expect(outcome.line).toContain('deleted its empty branch hl/refunds-total');
    expect(commandsCalled()).toContain('branch_delete_checked');
  });

  it('keeps the branch when nobody can tell if it is empty, so nothing is lost on a guess', async () => {
    runBranchState = null;

    const outcome = await performAreaAction({
      getState,
      sessionId: SESSION_ID,
      workMountId: WEB_MOUNT,
      action: { kind: 'dropArea', mount: 'payments-api' },
    });

    expect(outcome.line).toContain(
      'kept branch hl/refunds-total because it could not be told empty',
    );
    expect(commandsCalled()).not.toContain('branch_delete_checked');
  });

  it('keeps the branch when it was pushed', async () => {
    disk.remote = 'ccccccc2';

    const outcome = await performAreaAction({
      getState,
      sessionId: SESSION_ID,
      workMountId: WEB_MOUNT,
      action: { kind: 'dropArea', mount: API_MOUNT },
    });

    expect(outcome.kind).toBe('done');
    expect(outcome.line).toContain('kept branch hl/refunds-total that is pushed');
    expect(commandsCalled()).not.toContain('branch_delete_checked');
  });

  it('keeps the branch when the remote check fails, so an unpushed branch is never lost', async () => {
    disk.remote = new Error('could not reach the remote');

    const outcome = await performAreaAction({
      getState,
      sessionId: SESSION_ID,
      workMountId: WEB_MOUNT,
      action: { kind: 'dropArea', mount: API_MOUNT },
    });

    expect(outcome.kind).toBe('done');
    expect(outcome.line).toContain('could not be checked');
    expect(commandsCalled()).not.toContain('branch_delete_checked');
  });

  it('answers an area that is already dropped without touching git', async () => {
    await performAreaAction({
      getState,
      sessionId: SESSION_ID,
      workMountId: WEB_MOUNT,
      action: { kind: 'dropArea', mount: 'payments-api' },
    });
    calls.length = 0;

    const outcome = await performAreaAction({
      getState,
      sessionId: SESSION_ID,
      workMountId: WEB_MOUNT,
      action: { kind: 'dropArea', mount: 'payments-api' },
    });

    expect(outcome).toEqual({ kind: 'already', line: 'Already dropped: payments-api' });
    expect(calls).toEqual([]);
  });

  it('fails for an area the session does not have', async () => {
    const outcome = await performAreaAction({
      getState,
      sessionId: SESSION_ID,
      workMountId: WEB_MOUNT,
      action: { kind: 'dropArea', mount: 'notify-relay' },
    });

    expect(outcome.kind).toBe('failed');
    expect(await storedBranches()).toHaveLength(2);
  });
});
