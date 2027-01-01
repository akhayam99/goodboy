import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { insertProject, insertWorkspace } from '@goodboy/db';
import { folderPlaceIdOf } from '@goodboy/core/auto';
import type { Project, SessionId } from '@goodboy/types';
import { aProject, nextWorkspaceId } from '@goodboy/types/testing';
import {
  buildStoryWorkspace,
  connectedAnthropicState,
  emptyTurnStream,
  importStore,
  openStorySqlite,
  resetStoryStore,
  rowsOf,
  STORE_IMPORT_TIMEOUT_MS,
  storySpies,
  storySqlite,
  stubStoryInvoke,
  type StoryStore,
} from '../../../storyHarness';
import { pickTaskFolder } from '../../../runtime/auto/mount/pickTaskFolder';
import { readTaskPlaces } from '../../../runtime/auto/mount/readTaskPlaces';
import { folderPlacesOf } from './folderPlacesOf';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../storyHarness')).sqliteDbLibModuleMock(),
);
vi.mock('../../../../features/chat/turn', async () =>
  (await import('../../../storyHarness')).turnModuleMock(),
);
vi.mock('../../../../features/permissions/permissions', async () =>
  (await import('../../../storyHarness')).permissionsModuleMock(),
);
vi.mock('../../../../features/providers/providers', async () =>
  (await import('../../../storyHarness')).providersModuleMock(),
);
vi.mock('../../../../features/providers/routing', async () =>
  (await import('../../../storyHarness')).routingModuleMock(),
);
vi.mock('../../../../features/budget/budget', async () =>
  (await import('../../../storyHarness')).budgetModuleMock(),
);
vi.mock('../../../../features/worktree/worktree', async () =>
  (await import('../../../storyHarness')).worktreeModuleMock(),
);
vi.mock('../../../../shared/lib/repo', async () =>
  (await import('../../../storyHarness')).repoModuleMock(),
);
vi.mock('../../../../features/plans/plans', async () =>
  (await import('../../../storyHarness')).plansModuleMock(),
);

const workspace = buildStoryWorkspace({
  id: nextWorkspaceId(),
  name: 'Harborline',
  slug: 'harborline',
});
const folder = (name: string): Project =>
  aProject({ workspaceId: workspace.id, name, rootPath: `/work/${name}`, kind: 'folder' });
const repository = aProject({
  workspaceId: workspace.id,
  name: 'ledger-core',
  rootPath: '/work/ledger-core',
  kind: 'repo',
});

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await insertWorkspace({ db: await openStorySqlite(), workspace });
  useAppStore.setState({
    workspaces: [workspace],
    currentWorkspaceId: workspace.id,
    projects: [],
    sessions: [],
    archivedSessions: {},
    ...connectedAnthropicState(),
  });
  storySpies.scratchDirPrepare.mockResolvedValue('/tmp/goodboy-root/scratch/harborline');
  stubStoryInvoke({ workspaces_with_unread: [] });
  storySpies.runTurn.mockImplementation(() => emptyTurnStream());
});

type SessionParams = Readonly<{ projects: ReadonlyArray<Project> }>;

const sessionWith = async ({ projects }: SessionParams): Promise<SessionId> => {
  const db = storySqlite();
  for (const project of projects) {
    await insertProject({ db, project });
  }
  useAppStore.setState({ projects: [...projects] });
  const { session } = await useAppStore.getState().createSession({
    workspaceId: workspace.id,
    goal: 'Add a booking form',
    firstAgentKind: 'generic',
  });
  return session.id;
};

describe('the folders a Lead can work in', () => {
  it('no row in session_worktrees', async () => {
    const site = folder('harborline');
    const sessionId = await sessionWith({ projects: [site, repository] });

    const places = await folderPlacesOf({ state: useAppStore.getState(), sessionId });

    expect(places).toMatchObject([
      {
        id: folderPlaceIdOf({ projectId: site.id }),
        mountName: 'harborline',
        worktreePath: '/work/harborline',
        diskState: 'present',
      },
    ]);
    expect(await rowsOf({ sql: 'SELECT id FROM session_worktrees', params: [] })).toEqual([]);
  });

  it('a writer that names nothing is not sent to the notes folder', async () => {
    const sessionId = await sessionWith({ projects: [folder('acme-notes'), repository] });
    const mounts = await folderPlacesOf({ state: useAppStore.getState(), sessionId });
    const pickFor = (task: string) =>
      pickTaskFolder({
        ports: {
          readTaskPlaces: ({ sessionId: id, text }) =>
            readTaskPlaces({ get: useAppStore.getState, sessionId: id, text }),
        },
        sessionId,
        role: 'implementer',
        task,
        mounts,
      });

    expect(pickFor('Fix the rounding in the export')).toBeNull();
    expect(pickFor('Fix the rounding in ledger-core')).toBeNull();
    expect(pickFor('Tighten the intro in acme-notes')).toMatchObject({
      kind: 'picked',
      mount: { mountName: 'acme-notes' },
    });
  });

  it('says which folder is gone, and does not guess when it cannot be read', async () => {
    const sessionId = await sessionWith({ projects: [folder('harborline')] });
    stubStoryInvoke({ file_versions_folder_presence: 'missing' });
    const gone = await folderPlacesOf({ state: useAppStore.getState(), sessionId });
    stubStoryInvoke({
      file_versions_folder_presence: () => {
        throw new Error('permission denied');
      },
    });
    const unknown = await folderPlacesOf({ state: useAppStore.getState(), sessionId });

    expect(gone[0]?.diskState).toBe('missing');
    expect(unknown[0]?.diskState).toBe('unchecked');
  });

  it('leaves out a project that was disconnected', async () => {
    const sessionId = await sessionWith({
      projects: [{ ...folder('harborline'), disconnectedAt: repository.createdAt }],
    });

    expect(await folderPlacesOf({ state: useAppStore.getState(), sessionId })).toEqual([]);
  });
});

describe('cleaning up a session that worked in a folder', () => {
  it('every cleanup leaves every file', async () => {
    const site = folder('harborline');
    const sessionId = await sessionWith({ projects: [site] });

    await useAppStore.getState().ensureProjectMounted({
      sessionId,
      projectId: site.id,
      reason: 'The task needs it.',
    });
    await useAppStore.getState().archiveTask(sessionId);
    await useAppStore.getState().deleteTask(sessionId);

    const removals = [
      ...storySpies.removeWorktree.mock.calls,
      ...storySpies.removeWorktreeChecked.mock.calls,
      ...storySpies.removeWorktreeFolder.mock.calls,
      ...storySpies.removeSessionDirectory.mock.calls,
      ...storySpies.tauriInvoke.mock.calls.filter(([command]) =>
        /remove|delete|tidy|purge|clear|move/.test(String(command)),
      ),
    ];
    expect(removals.length).toBeGreaterThan(0);
    expect(JSON.stringify(removals)).not.toContain(site.rootPath);
  });
});
