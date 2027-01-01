import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { insertProject, insertWorkspace, setProjectValue, setSetting } from '@goodboy/db';
import { nextWorkspaceId } from '@goodboy/types/testing';
import { brandId, type MountId, type ProjectId, type SessionId } from '@goodboy/types';
import { withMountLock } from './slices/project-mounts/mountLocks';
import { mountReadiness } from './slices/project-mounts/prepareNewWorktree/mountReadiness';
import { forkAutoBranch } from './runtime/auto/mount/forkAutoBranch';
import { mountAutoProject } from './runtime/auto/mount/mountAutoProject';
import { mountAutoTaskFolders } from './runtime/auto/mountAutoTaskFolders';
import type { MountProjectParams } from './runtime/auto/ports';
import {
  buildStoryProject,
  buildStoryWorkspace,
  connectedAnthropicState,
  importStore,
  openStorySqlite,
  resetStoryStore,
  rowsOf,
  STORE_IMPORT_TIMEOUT_MS,
  storySpies,
  storySqlite,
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
vi.mock('../features/worktree/worktree', async () => ({
  ...(await import('./storyHarness')).worktreeModuleMock(),
  worktreeBranch: async ({ worktreePath }: DiskParams) => diskBranches.get(worktreePath) ?? null,
  worktreeStatus: async ({ worktreePath }: DiskParams) => ({
    branch: diskBranches.get(worktreePath) ?? null,
    workingTree: { kind: 'known', staged: 0, unstaged: 0, untracked: 0, unmerged: 0 },
  }),
}));
vi.mock('../shared/lib/repo', async () => (await import('./storyHarness')).repoModuleMock());
vi.mock('../features/plans/plans', async () => (await import('./storyHarness')).plansModuleMock());

const workspace = buildStoryWorkspace({
  id: nextWorkspaceId(),
  name: 'Harborline',
  slug: 'harborline',
});
const elsewhere = buildStoryWorkspace({
  id: nextWorkspaceId(),
  name: 'Northwind',
  slug: 'northwind',
});
const BRANCH = 'ak/feat-new-explore';
const REASON = 'The user asked for a worktree.';

const projectNamed = (name: string, workspaceId = workspace.id) =>
  buildStoryProject({
    id: brandId<ProjectId>({
      value: `project-${workspace.id === workspaceId ? '' : 'other-'}${name}`,
    }),
    workspaceId,
    name,
    kind: 'repo',
    rootPath: `/work/${workspaceId === workspace.id ? 'harborline' : 'northwind'}/${name}`,
  });

const ledger = projectNamed('ledger-core');
const relay = projectNamed('notify-relay');
const payments = projectNamed('payments-api');
const portal = projectNamed('acme-portal');
const otherRelay = projectNamed('notify-relay', elsewhere.id);

type DiskParams = {
  readonly worktreePath: string;
};

let useAppStore: StoryStore;
let branchNames: ReadonlyArray<string> = [];
const diskBranches = new Map<string, string>();

beforeAll(async () => {
  useAppStore = await importStore();
  const { listBranchNames } = await import('../features/worktree/worktree');
  vi.mocked(listBranchNames).mockImplementation(async () => branchNames);
}, STORE_IMPORT_TIMEOUT_MS);

const mountedProjects = async (sessionId: SessionId) =>
  (
    await rowsOf<{ project_id: string; branch: string }>({
      sql: 'SELECT project_id, branch FROM session_worktrees WHERE session_id = ? ORDER BY project_id',
      params: [sessionId],
    })
  ).map((row) => ({ projectId: row.project_id, branch: row.branch }));

const bootSession = async (): Promise<SessionId> => {
  const { session } = await useAppStore.getState().createSession({
    workspaceId: workspace.id,
    goal: 'Reconcile the Harborline ledger export',
    firstAgentKind: 'generic',
  });
  return session.id;
};

type CallParams = {
  readonly sessionId: SessionId;
  readonly name: string;
  readonly mode: MountProjectParams['mode'];
  readonly branch?: string | null;
};

const call = ({ sessionId, name, mode, branch = BRANCH }: CallParams) =>
  mountAutoProject({
    get: useAppStore.getState,
    params: { sessionId, name, branch, reason: REASON, mode },
  });

beforeEach(async () => {
  await resetStoryStore();
  const db = await openStorySqlite();
  await insertWorkspace({ db, workspace });
  await insertWorkspace({ db, workspace: elsewhere });
  for (const project of [ledger, relay, payments, portal, otherRelay]) {
    await insertProject({ db, project });
  }
  useAppStore.setState({
    workspaces: [workspace, elsewhere],
    currentWorkspaceId: workspace.id,
    projects: [ledger, relay, payments, portal, otherRelay],
    sessions: [],
    archivedSessions: {},
    ...connectedAnthropicState(),
  });
  stubStoryInvoke({
    workspaces_with_unread: [],
    gh_run: { stdout: '', stderr: 'no git remotes found', exitCode: 1 },
  });
  storySpies.scratchDirPrepare.mockResolvedValue('/tmp/goodboy-root/scratch/harborline');
  branchNames = [];
  diskBranches.clear();
  storySpies.createWorktree.mockReset();
  storySpies.createWorktree.mockImplementation(async (args: unknown) => {
    const repoPath = Reflect.get(Object(args), 'repoPath');
    const named: unknown = Reflect.get(Object(args), 'branchName');
    const branchName = typeof named === 'string' ? named : 'goodboy/export';
    const folder = typeof named === 'string' ? named.replaceAll('/', '-') : 'export';
    const worktreePath = `${String(repoPath)}/.goodboy/worktrees/${folder}`;
    diskBranches.set(worktreePath, branchName);
    return { worktreePath, branchName, slug: 'export', reused: false };
  });
});

describe('mountAutoProject on the real store', () => {
  it('finds the project by name in the workspace of that session and mounts it on the branch', async () => {
    const sessionId = await bootSession();
    const ensure = vi.spyOn(useAppStore.getState(), 'ensureProjectMounted');
    useAppStore.setState({ ensureProjectMounted: ensure });

    const outcome = await call({ sessionId, name: ' Notify-Relay ', mode: 'mount' });

    expect(ensure).toHaveBeenCalledWith({
      sessionId,
      projectId: relay.id,
      reason: REASON,
      isReadyForAgent: true,
      branch: BRANCH,
    });
    expect(outcome).toEqual({ kind: 'mounted', name: 'notify-relay', branch: BRANCH });
    expect(await mountedProjects(sessionId)).toEqual([{ projectId: relay.id, branch: BRANCH }]);
  });

  it('answers with the place of a project that works in its folder and attaches nothing', async () => {
    const folder = { ...projectNamed('harborline-app'), kind: 'folder' as const };
    await insertProject({ db: storySqlite(), project: folder });
    useAppStore.setState((state) => ({ projects: [...state.projects, folder] }));
    const sessionId = await bootSession();

    const outcome = await call({ sessionId, name: 'Harborline-App', mode: 'ask' });

    expect(outcome).toEqual({
      kind: 'in-folder',
      name: 'harborline-app',
      path: folder.rootPath,
    });
    expect((await mountedProjects(sessionId)).map((row) => row.projectId)).not.toContain(folder.id);
  });

  it('never reaches a project of another workspace', async () => {
    const sessionId = await bootSession();
    useAppStore.setState({ projects: [otherRelay] });

    const outcome = await call({ sessionId, name: 'notify-relay', mode: 'mount' });

    expect(outcome).toEqual({ kind: 'unknown' });
    expect(await mountedProjects(sessionId)).toEqual([]);
  });

  it('asks without touching the disk at Every step', async () => {
    const sessionId = await bootSession();

    const outcome = await call({ sessionId, name: 'ledger-core', mode: 'ask' });

    expect(outcome).toEqual({ kind: 'ask', name: 'ledger-core' });
    expect(storySpies.createWorktree).not.toHaveBeenCalled();
    expect(await mountedProjects(sessionId)).toEqual([]);
  });

  it('mounts under the allowance, then asks once the allowance is used up', async () => {
    const sessionId = await bootSession();

    const first = await call({ sessionId, name: 'ledger-core', mode: 'allowance' });
    const second = await call({ sessionId, name: 'notify-relay', mode: 'allowance' });
    const third = await call({ sessionId, name: 'payments-api', mode: 'allowance' });
    const fourth = await call({ sessionId, name: 'acme-portal', mode: 'allowance' });

    expect([first.kind, second.kind, third.kind]).toEqual(['mounted', 'mounted', 'mounted']);
    expect(fourth).toEqual({ kind: 'ask', name: 'acme-portal' });
    expect(await mountedProjects(sessionId)).toHaveLength(3);
  });

  it('reports a failed mount with its reason and leaves nothing mounted', async () => {
    const sessionId = await bootSession();
    storySpies.createWorktree.mockRejectedValue(new Error('the branch is in use'));

    const outcome = await call({ sessionId, name: 'ledger-core', mode: 'mount' });

    expect(outcome).toMatchObject({ kind: 'failed', name: 'ledger-core' });
    expect(outcome.kind === 'failed' ? outcome.error : '').toContain('the branch is in use');
    expect(await mountedProjects(sessionId)).toEqual([]);
  });

  it('opens a second branch of a project in a folder beside the first', async () => {
    const sessionId = await bootSession();
    await call({ sessionId, name: 'ledger-core', mode: 'mount', branch: 'ak/old-branch' });

    const outcome = await call({ sessionId, name: 'ledger-core', mode: 'mount' });

    expect(outcome).toEqual({ kind: 'mounted', name: 'ledger-core', branch: BRANCH });
    expect((await mountedProjects(sessionId)).map((mount) => mount.branch).sort()).toEqual([
      BRANCH,
      'ak/old-branch',
    ]);
  });

  it('asks before a second branch when the level asks for each folder', async () => {
    const sessionId = await bootSession();
    await call({ sessionId, name: 'ledger-core', mode: 'mount', branch: 'ak/old-branch' });

    expect(await call({ sessionId, name: 'ledger-core', mode: 'ask' })).toEqual({
      kind: 'ask',
      name: 'ledger-core',
    });
    expect(await mountedProjects(sessionId)).toHaveLength(1);
  });

  it('opens a branch that exists already on its own commits', async () => {
    const sessionId = await bootSession();
    await call({ sessionId, name: 'ledger-core', mode: 'mount', branch: 'ak/old-branch' });
    branchNames = ['main', 'ak/old-branch', 'fix/late-fees'];

    const outcome = await call({
      sessionId,
      name: 'ledger-core',
      mode: 'mount',
      branch: 'fix/late-fees',
    });

    expect(outcome).toEqual({
      kind: 'mounted',
      name: 'ledger-core',
      branch: 'fix/late-fees',
      isExisting: true,
    });
    expect(storySpies.createWorktree).toHaveBeenLastCalledWith(
      expect.objectContaining({ existingBranch: 'fix/late-fees' }),
    );
  });

  it('says which folder holds a branch that git cannot open twice', async () => {
    const sessionId = await bootSession();
    await call({ sessionId, name: 'ledger-core', mode: 'mount', branch: 'ak/old-branch' });
    storySpies.createWorktree.mockRejectedValueOnce(
      Object.assign(new Error('already checked out at /work/other'), { kind: 'branch_in_use' }),
    );

    const outcome = await call({ sessionId, name: 'ledger-core', mode: 'mount' });

    expect(outcome).toMatchObject({ kind: 'held', branch: BRANCH });
    expect(await mountedProjects(sessionId)).toHaveLength(1);
  });

  it('picks the project of the session workspace when another workspace holds the same name', async () => {
    const sessionId = await bootSession();
    useAppStore.setState({ projects: [otherRelay, relay] });

    const outcome = await call({ sessionId, name: 'notify-relay', mode: 'mount' });

    expect(outcome).toEqual({ kind: 'mounted', name: 'notify-relay', branch: BRANCH });
    expect(await mountedProjects(sessionId)).toEqual([{ projectId: relay.id, branch: BRANCH }]);
  });

  it('finds the mount on the requested branch among several mounts of one project', async () => {
    const sessionId = await bootSession();
    await call({ sessionId, name: 'ledger-core', mode: 'mount', branch: 'ak/branch-a' });
    const forked = await useAppStore.getState().forkMount({
      sessionId,
      projectId: ledger.id,
      branch: 'ak/branch-b',
    });

    const outcome = await call({
      sessionId,
      name: 'ledger-core',
      mode: 'mount',
      branch: forked.branch,
    });

    expect(outcome).toEqual({ kind: 'mounted', name: 'ledger-core', branch: forked.branch });
    expect(forked.branch).not.toBe('ak/branch-a');
  });

  it('opens the named branch too when the request finishes on another one, in the same session', async () => {
    const sessionId = await bootSession();
    const realEnsure = useAppStore.getState().ensureProjectMounted;
    const otherSession = await bootSession();
    useAppStore.setState({
      ensureProjectMounted: async (input) => {
        const result = await realEnsure({ ...input, branch: 'ak/late-branch' });
        useAppStore.setState({ currentWorkspaceId: elsewhere.id });
        return result;
      },
    });

    const outcome = await call({ sessionId, name: 'ledger-core', mode: 'mount' });

    expect(outcome).toEqual({ kind: 'mounted', name: 'ledger-core', branch: BRANCH });
    expect((await mountedProjects(sessionId)).map((mount) => mount.branch).sort()).toEqual([
      BRANCH,
      'ak/late-branch',
    ]);
    expect(await mountedProjects(otherSession)).toEqual([]);
  });

  it('reports a project already on the named branch, or with no branch named, as mounted', async () => {
    const sessionId = await bootSession();
    await call({ sessionId, name: 'ledger-core', mode: 'mount' });

    expect(await call({ sessionId, name: 'ledger-core', mode: 'mount' })).toEqual({
      kind: 'mounted',
      name: 'ledger-core',
      branch: BRANCH,
    });
    expect(await call({ sessionId, name: 'ledger-core', mode: 'mount', branch: null })).toEqual({
      kind: 'mounted',
      name: 'ledger-core',
      branch: BRANCH,
    });
  });

  describe('a new mount is ready before its first agent', () => {
    const SETUP = 'pnpm install --frozen-lockfile';

    beforeEach(async () => {
      await setSetting(
        storySqlite(),
        'repo_trust.entries',
        JSON.stringify([{ repoKey: '', digest: 'setup', isTrusted: true }]),
      );
    });

    const stubSetup = async (exitCode: number, stderr: string) => {
      await setProjectValue({
        db: storySqlite(),
        projectId: ledger.id,
        key: 'worktree.setup',
        value: SETUP,
      });
      const run = vi.fn(async () => ({ exitCode, stdout: '', stderr }));
      useAppStore.setState({ runDiscoveredScript: run });
      return run;
    };

    it('installs from the lockfile in the new folder before the call returns', async () => {
      const sessionId = await bootSession();
      const run = await stubSetup(0, '');

      const outcome = await call({ sessionId, name: 'ledger-core', mode: 'mount' });

      expect(outcome.kind).toBe('mounted');
      expect(run).toHaveBeenCalledWith(
        expect.objectContaining({
          sessionId,
          command: SETUP,
          cwd: '/work/harborline/ledger-core/.goodboy/worktrees/ak-feat-new-explore',
        }),
      );
      expect(useAppStore.getState().mountSetupFacts).toEqual({});
    });

    it('waits for the person in a project whose setup was never allowed', async () => {
      const sessionId = await bootSession();
      await setSetting(storySqlite(), 'repo_trust.entries', '[]');
      const run = await stubSetup(0, '');

      const outcome = await call({ sessionId, name: 'ledger-core', mode: 'mount' });

      expect(outcome.kind).toBe('mounted');
      expect(run).not.toHaveBeenCalled();
      expect(Object.values(useAppStore.getState().mountSetupFacts)[0]).toContain('has not allowed');
    });

    it('keeps one fact line for the agent when the install fails', async () => {
      const sessionId = await bootSession();
      await stubSetup(1, 'ERR_PNPM_OUTDATED_LOCKFILE');

      const outcome = await call({ sessionId, name: 'ledger-core', mode: 'mount' });

      expect(outcome.kind).toBe('mounted');
      const facts = Object.values(useAppStore.getState().mountSetupFacts);
      expect(facts).toHaveLength(1);
      expect(facts[0]).toContain(SETUP);
      expect(facts[0]).toContain('ERR_PNPM_OUTDATED_LOCKFILE');
    });

    it('keeps the repository lock free while the install runs', async () => {
      const sessionId = await bootSession();
      await setProjectValue({
        db: storySqlite(),
        projectId: ledger.id,
        key: 'worktree.setup',
        value: SETUP,
      });
      const releases: Array<() => void> = [];
      const run = vi.fn(
        () =>
          new Promise<{ exitCode: number; stdout: string; stderr: string }>((resolve) => {
            releases.push(() => resolve({ exitCode: 0, stdout: '', stderr: '' }));
          }),
      );
      useAppStore.setState({ runDiscoveredScript: run });

      const pending = call({ sessionId, name: 'ledger-core', mode: 'mount' });
      await vi.waitFor(() => expect(run).toHaveBeenCalled());
      const other = await withMountLock({
        key: `repo:${ledger.rootPath}`,
        run: async () => 'free',
      });
      releases.forEach((release) => release());

      expect(other).toBe('free');
      expect((await pending).kind).toBe('mounted');
    });

    it('installs a named area before the delegated child starts', async () => {
      const sessionId = await bootSession();
      const run = await stubSetup(0, '');

      const added = await mountAutoTaskFolders({
        get: useAppStore.getState,
        params: { sessionId, requested: 'ledger-core', text: 'Reconcile the export' },
      });

      expect(added.mounted).toEqual(['ledger-core']);
      expect(run).toHaveBeenCalledWith(expect.objectContaining({ sessionId, command: SETUP }));
    });

    it('gives a writer its own folder at once, and the setup is waited for apart', async () => {
      const sessionId = await bootSession();
      await call({ sessionId, name: 'ledger-core', mode: 'mount' });
      const run = await stubSetup(1, 'ERR_PNPM_OUTDATED_LOCKFILE');
      const fork = (branch: string) =>
        forkAutoBranch({
          get: useAppStore.getState,
          params: { sessionId, projectId: ledger.id, branch },
        });

      const [first, second] = [await fork('export-totals'), await fork('retry-cap')];
      if (first?.kind !== 'forked' || second?.kind !== 'forked') {
        throw new Error('two new folders were expected');
      }
      const mountId = brandId<MountId>({ value: first.mountId });
      await mountReadiness.wait({ mountId });
      await mountReadiness.wait({ mountId: brandId<MountId>({ value: second.mountId }) });

      expect(run).toHaveBeenCalledTimes(2);
      expect(mountReadiness.pendingIds()).toEqual([]);
      expect(useAppStore.getState().mountSetupFacts[first.mountId]).toContain(SETUP);
      const branches = (await mountedProjects(sessionId)).map((mount) => mount.branch);
      expect(branches).toHaveLength(3);
      expect(branches).toContain(BRANCH);
      for (const name of ['export-totals', 'retry-cap']) {
        expect(branches.filter((branch) => branch.endsWith(`/${name}`))).toHaveLength(1);
      }
      expect(await fork('export-totals')).toEqual({ ...first, isExisting: true });
      expect(await mountedProjects(sessionId)).toHaveLength(3);
    });

    it('says that a branch is taken instead of using it, and can be asked again', async () => {
      const sessionId = await bootSession();
      await call({ sessionId, name: 'ledger-core', mode: 'mount' });
      storySpies.createWorktree.mockRejectedValueOnce(
        Object.assign(new Error('the branch is checked out elsewhere'), { kind: 'branch_in_use' }),
      );

      const outcome = await forkAutoBranch({
        get: useAppStore.getState,
        params: { sessionId, projectId: ledger.id, branch: 'retry-cap' },
      });

      expect(outcome).toMatchObject({ kind: 'held' });
      expect(await mountedProjects(sessionId)).toHaveLength(1);
      const again = await forkAutoBranch({
        get: useAppStore.getState,
        params: { sessionId, projectId: ledger.id, branch: 'retry-cap' },
      });
      expect(again.kind).toBe('forked');
      expect(await mountedProjects(sessionId)).toHaveLength(2);
    });

    it('runs nothing for a mount the person opens by hand', async () => {
      const sessionId = await bootSession();
      const run = await stubSetup(0, '');

      await useAppStore.getState().ensureProjectMounted({
        sessionId,
        projectId: ledger.id,
        reason: REASON,
        branch: BRANCH,
      });

      expect(run).not.toHaveBeenCalled();
    });
  });
});
