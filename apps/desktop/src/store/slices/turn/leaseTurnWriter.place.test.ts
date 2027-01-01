import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  insertProject,
  insertSessionEvent,
  insertSessionWorktree,
  listSessionMounts,
  updateSessionMountLifecycle,
} from '@goodboy/db';
import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type MountId,
  type Project,
  type SessionEventId,
  type SessionEventKind,
  type SessionId,
  type SessionProjectMount,
  type TurnEvent,
} from '@goodboy/types';
import { aProject } from '@goodboy/types/testing';
import { testTurn } from '../../../features/file-versions/testing/testTurn';
import { CommandError } from '../../../shared/lib/invokeCommand';
import {
  importStore,
  STORE_IMPORT_TIMEOUT_MS,
  storySpies,
  storySqlite,
  type StoryStore,
} from '../../storyHarness';
import { createFolderTurnKit } from './folderLease/testing/createFolderTurnKit';
import { inPlaceSnapshot } from './inPlaceSnapshot';
import { summarizerQueues } from './turnHelpers';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).sqliteDbLibModuleMock(),
);
vi.mock('../../../features/chat/turn', async () =>
  (await import('../../storyHarness')).turnModuleMock(),
);
vi.mock('../../../features/permissions/permissions', async () =>
  (await import('../../storyHarness')).permissionsModuleMock(),
);
vi.mock('../../../features/providers/providers', async () =>
  (await import('../../storyHarness')).providersModuleMock(),
);
vi.mock('../../../features/providers/routing', async () =>
  (await import('../../storyHarness')).routingModuleMock(),
);
vi.mock('../../../features/budget/budget', async () =>
  (await import('../../storyHarness')).budgetModuleMock(),
);
vi.mock('../../../features/worktree/worktree', async () =>
  (await import('../../storyHarness')).worktreeModuleMock(),
);
vi.mock('../../../shared/lib/repo', async () =>
  (await import('../../storyHarness')).repoModuleMock(),
);
vi.mock('../../../features/plans/plans', async () =>
  (await import('../../storyHarness')).plansModuleMock(),
);

let useAppStore: StoryStore;
let kit: ReturnType<typeof createFolderTurnKit>;

beforeAll(async () => {
  useAppStore = await importStore();
  kit = createFolderTurnKit({ useAppStore });
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await kit.reset();
});

afterEach(async () => {
  vi.useRealTimers();
  await vi.waitFor(() => expect(summarizerQueues.size).toBe(0));
});

const BRANCH_PATH = '/tmp/worktrees/harborline-prices';

type ListedArgs = Readonly<{ args: Readonly<{ folderPath: string }> }>;

type BranchParams = Readonly<{ project: Project; sessionId: SessionId; path: string }>;

const aBranchOf = ({ project, sessionId, path }: BranchParams): SessionProjectMount => ({
  mountId: brandId<MountId>({ value: 'mount-prices' }),
  sessionId,
  projectId: project.id,
  mountName: project.name,
  worktreePath: path,
  lastWorktreePath: null,
  repoRoot: project.rootPath,
  branch: 'dr/prices',
  baseBranch: 'main',
  parallelIndex: 0,
  isAttached: true,
  diskState: 'present',
  revision: 0,
});

const MOVED = '/tmp/Volumes/Work/harborline';

const publish = () =>
  storySqlite().execute("UPDATE projects SET kind = 'repo' WHERE id = ?", [kit.project.id]);

const move = () =>
  storySqlite().execute('UPDATE projects SET root_path = ? WHERE id = ?', [MOVED, kit.project.id]);

const spawnedIn = () => storySpies.runTurn.mock.calls.map(([args]) => args?.workingDir);

describe('the place is read again once the folder is free', () => {
  it('published while waiting: the turn starts again on a branch and never writes in the folder', async () => {
    const agent = await kit.startAgent();
    const ensureProjectMounted = vi.fn(async () => ({
      status: 'already-mounted' as const,
      mountIds: [],
    }));
    useAppStore.setState({ ensureProjectMounted });
    kit.holders.set(kit.root, 'agent-elsewhere');
    const turn = kit.send(agent);
    await kit.untilWaiting(agent);

    await publish();
    kit.freeFolder();
    await turn;

    expect(ensureProjectMounted).toHaveBeenCalledWith(
      expect.objectContaining({ sessionId: agent.sessionId, projectId: kit.project.id }),
    );
    expect(spawnedIn()).not.toContain(kit.root);
    expect(kit.holders.size).toBe(0);
    expect(useAppStore.getState().projects[0]?.kind).toBe('repo');
  });

  it('folder moved while waiting: the turn writes in the new place', async () => {
    const agent = await kit.startAgent();
    kit.holders.set(kit.root, 'agent-elsewhere');
    const turn = kit.send(agent);
    await kit.untilWaiting(agent);

    await move();
    kit.freeFolder();
    await turn;

    expect(spawnedIn()).toEqual([MOVED]);
    expect(kit.holders.size).toBe(0);
  });

  it('a child of the Lead goes back to it instead of starting elsewhere', async () => {
    const agent = await kit.startAgent();
    kit.holders.set(kit.root, 'agent-elsewhere');
    const turn = kit.send({
      ...agent,
      extra: {
        origin: 'delegation',
        folderTarget: { projectId: kit.project.id, path: kit.root },
      },
    });
    const refused = expect(turn).rejects.toThrow(
      'harborline now works on branches. Send this work again.',
    );
    await kit.untilWaiting(agent);

    await publish();
    kit.freeFolder();

    await refused;
    expect(storySpies.runTurn).not.toHaveBeenCalled();
    expect(kit.holders.size).toBe(0);
    expect(useAppStore.getState().agentTurnState[agent.agentId]?.kind).toBe('idle');
  });

  it.each([
    { beside: 'alone', others: 0 },
    { beside: 'next to a folder', others: 1 },
  ])(
    'published before the turn ($beside): it starts on a branch of that project',
    async ({ others }) => {
      const agent = await kit.startAgent();
      const notes = aProject({
        workspaceId: kit.workspace.id,
        name: 'acme-notes',
        rootPath: '/tmp/Projects/acme-notes',
        kind: 'folder',
      });
      const turn = testTurn({ runId: 'run-before', folderPath: kit.root, changes: [] });
      kit.stubInvoke({
        overrides: {
          file_versions_folder_list_turns: ({ args }: ListedArgs) =>
            args.folderPath === kit.root ? [turn] : [],
        },
      });
      const ensureProjectMounted = vi.fn(async () => {
        useAppStore.setState({
          sessionProjectMounts: {
            [agent.sessionId]: [
              aBranchOf({ project: kit.project, sessionId: agent.sessionId, path: BRANCH_PATH }),
            ],
          },
        });
        return { status: 'already-mounted' as const, mountIds: [] };
      });
      useAppStore.setState({
        ensureProjectMounted,
        projects: [{ ...kit.project, kind: 'repo' }, ...(others === 0 ? [] : [notes])],
      });

      await kit.send(agent);

      expect(ensureProjectMounted).toHaveBeenCalledOnce();
      expect(ensureProjectMounted).toHaveBeenCalledWith(
        expect.objectContaining({ sessionId: agent.sessionId, projectId: kit.project.id }),
      );
      expect(spawnedIn()).toEqual([BRANCH_PATH]);
    },
  );

  const PAST = brandId<IsoDateTime>({ value: '2026-12-01T00:00:00.000Z' });

  type PastParams = Readonly<{ project: Project; sessionId: SessionId }>;

  const closeABranchOf = async ({ project, sessionId }: PastParams): Promise<void> => {
    const mountId = brandId<MountId>({ value: `mount-closed-${sessionId}` });
    await insertSessionWorktree(storySqlite(), {
      id: mountId,
      sessionId,
      worktreePath: BRANCH_PATH,
      branch: 'dr/prices',
      parallelIndex: 1,
      projectId: project.id,
      mountName: project.name,
      createdAt: Date.parse(PAST),
    });
    await updateSessionMountLifecycle({
      db: storySqlite(),
      sessionId,
      mountId,
      worktreePath: null,
      isAttached: false,
      diskState: 'removed',
      expectedRevision: 0,
      updatedAt: PAST,
    });
    expect(await listSessionMounts({ db: storySqlite(), sessionId })).toHaveLength(1);
  };

  type PastEventParams = PastParams & Readonly<{ kind: SessionEventKind }>;

  const remember = ({ project, sessionId, kind }: PastEventParams): Promise<void> =>
    insertSessionEvent({
      db: storySqlite(),
      event: {
        id: brandId<SessionEventId>({ value: `event-${sessionId}` }),
        sessionId,
        kind,
        payload: { projectId: project.id, projectName: project.name, branch: 'dr/prices' },
        createdAt: PAST,
      },
    });

  type AgentParams = Readonly<{ sessionId: SessionId; agentId: AgentId }>;

  const goOnAfterPublish = async ({ sessionId, agentId }: AgentParams) => {
    const turn = testTurn({ runId: 'run-before', folderPath: kit.root, changes: [] });
    kit.stubInvoke({ overrides: { file_versions_folder_list_turns: [turn] } });
    const ensureProjectMounted = vi.fn(async () => {
      useAppStore.setState({
        sessionProjectMounts: {
          [sessionId]: [aBranchOf({ project: kit.project, sessionId, path: BRANCH_PATH })],
        },
      });
      return { status: 'already-mounted' as const, mountIds: [] };
    });
    useAppStore.setState({ ensureProjectMounted, projects: [{ ...kit.project, kind: 'repo' }] });
    await kit.send({ sessionId, agentId });
    return ensureProjectMounted;
  };

  it('a branch that was closed or cleaned up does not come back by itself', async () => {
    const agent = await kit.startAgent();
    await closeABranchOf({ project: kit.project, sessionId: agent.sessionId });

    expect(await goOnAfterPublish(agent)).not.toHaveBeenCalled();
    expect(storySpies.runTurn).toHaveBeenCalledOnce();
  });

  it.each(['project_materialized', 'worktree_created', 'project_detached'] as const)(
    'a branch taken out of the session does not come back by itself (%s)',
    async (kind) => {
      const agent = await kit.startAgent();
      await remember({ project: kit.project, sessionId: agent.sessionId, kind });

      expect(await goOnAfterPublish(agent)).not.toHaveBeenCalled();
      expect(storySpies.runTurn).toHaveBeenCalledOnce();
    },
  );

  it('a branch of another project, or one that could not be made, does not count', async () => {
    const agent = await kit.startAgent();
    const other = aProject({
      workspaceId: kit.workspace.id,
      name: 'ledger-core',
      rootPath: '/tmp/Projects/ledger-core',
      kind: 'repo',
    });
    await insertProject({ db: storySqlite(), project: other });
    await closeABranchOf({ project: other, sessionId: agent.sessionId });
    await remember({
      project: kit.project,
      sessionId: agent.sessionId,
      kind: 'project_materialization_refused',
    });

    expect(await goOnAfterPublish(agent)).toHaveBeenCalledOnce();
    expect(spawnedIn()).toEqual([BRANCH_PATH]);
  });

  it('a session that never wrote in a published folder gets no branch by itself', async () => {
    const agent = await kit.startAgent();
    const ensureProjectMounted = vi.fn(async () => ({
      status: 'already-mounted' as const,
      mountIds: [],
    }));
    useAppStore.setState({
      ensureProjectMounted,
      projects: [{ ...kit.project, kind: 'repo' }],
    });

    await kit.send(agent);

    expect(ensureProjectMounted).not.toHaveBeenCalled();
  });

  it('a folder that is gone never starts a turn, and says what to do', async () => {
    const agent = await kit.startAgent();
    kit.stubInvoke({ overrides: { file_versions_folder_presence: 'missing' } });

    await expect(kit.send(agent)).rejects.toThrow(
      'The folder of harborline is gone. Choose it again, then retry.',
    );
    expect(storySpies.acquireWriteSet).not.toHaveBeenCalled();
    expect(storySpies.runTurn).not.toHaveBeenCalled();
  });

  it('a target that names one folder writes in that one only', async () => {
    const agent = await kit.startAgent();

    await expect(
      kit.send({
        ...agent,
        extra: { folderTarget: { projectId: kit.project.id, path: MOVED } },
      }),
    ).rejects.toThrow('The folder of harborline moved.');
    await kit.send({
      ...agent,
      extra: { folderTarget: { projectId: kit.project.id, path: kit.root } },
    });

    expect(spawnedIn()).toEqual([kit.root]);
  });
});

const failSpawnWith = ({ kind }: { readonly kind: string }) =>
  storySpies.runTurn.mockImplementation(() =>
    (async function* stream(): AsyncIterable<TurnEvent> {
      yield* [];
      throw new CommandError({ kind, message: 'raw words of the engine' });
    })(),
  );

const errorsOf = ({ agentId }: { readonly agentId: AgentId }) =>
  (useAppStore.getState().transcripts[agentId] ?? []).flatMap((event) =>
    event.kind === 'error' ? [{ message: event.message, retryable: event.retryable }] : [],
  );

describe('a folder lost while the turn starts', () => {
  it('says the folder is gone, not that a copy of a fix is', async () => {
    const agent = await kit.startAgent();
    const onSettled = vi.fn();
    failSpawnWith({ kind: 'working_dir_missing' });

    await kit.send({ ...agent, extra: { onSettled } }).catch(() => undefined);

    expect(errorsOf(agent)).toEqual([
      {
        message: 'The folder of harborline is gone. Choose it again, then retry.',
        retryable: true,
      },
    ]);
    expect(onSettled).toHaveBeenCalledWith(
      expect.objectContaining({ hasFailed: true, failureReason: 'folder_gone' }),
    );
  });

  it('says another session took it when the spawn finds the lease gone', async () => {
    const agent = await kit.startAgent();
    failSpawnWith({ kind: 'writer_lease_not_owned' });

    await kit.send(agent).catch(() => undefined);

    expect(storySpies.runTurn).toHaveBeenCalledOnce();
    expect(errorsOf(agent)).toEqual([
      { message: 'Another session took harborline. Retry.', retryable: true },
    ]);
  });
});

describe('a lease taken by someone else', () => {
  it('stops the turn before the spawn and says who has the folder', async () => {
    const agent = await kit.startAgent();
    kit.stubInvoke({ overrides: { worktree_write_set_renew: false } });
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    inPlaceSnapshot.install({
      port: {
        prepare: async () => {
          await vi.advanceTimersByTimeAsync(31_000);
        },
        begin: async () => null,
      },
    });

    await expect(kit.send(agent)).rejects.toThrow('Another session took harborline. Retry.');
    expect(storySpies.runTurn).not.toHaveBeenCalled();
  });
});
