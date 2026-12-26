import { aProject, aSession, aWorkspace } from '@goodboy/types/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  brandId,
  type IsoDateTime,
  type MountId,
  type Session,
  type SessionId,
  type Project,
  type ProjectId,
  type Workspace,
  type WorkspaceId,
} from '@goodboy/types';
import { sessionRequestFetchOf } from '../review-source/sessionRequestFetchOf';

type StoreState = Record<string, unknown>;

const store: { state: StoreState } = { state: {} };

const SESSION_ID = brandId<SessionId>({ value: 'session-1' });
const WORKSPACE_ID = 'workspace-1' as WorkspaceId;
const PROJECT_ID = 'project-1' as ProjectId;
const MOUNT_ID = 'mount-1' as MountId;

const ACTIVITY_AT = '2026-07-27T10:00:00.000Z' as IsoDateTime;

const createSession = (id: SessionId): Session =>
  aSession({
    id,
    workspaceId: WORKSPACE_ID,
    activeProjectId: PROJECT_ID,
    goal: 'ship the fix',
    state: { kind: 'idle', lastActivityAt: ACTIVITY_AT },
    createdAt: ACTIVITY_AT,
    updatedAt: ACTIVITY_AT,
  });

const createWorkspace = (): Workspace => aWorkspace({ id: WORKSPACE_ID });

const createProject = (kind: Project['kind'] = 'repo'): Project =>
  aProject({
    id: PROJECT_ID,
    workspaceId: WORKSPACE_ID,
    rootPath: '/tmp/ws',
    name: 'project',
    kind,
  });

const setProjectScope = ({ kind = 'repo' }: { readonly kind?: Project['kind'] } = {}): void => {
  store.state.workspaces = [createWorkspace()];
  store.state.projects = [createProject(kind)];
  store.state.sessionProjectMounts = {
    [SESSION_ID]: [
      {
        mountId: MOUNT_ID,
        projectId: PROJECT_ID,
        mountName: 'project',
        repoRoot: '/tmp/ws',
        worktreePath: '/tmp/ws-worktree',
        branch: kind === 'repo' ? 'ak/feat-thing' : '',
      },
    ],
  };
  store.state.sessionActiveProject = { [SESSION_ID]: PROJECT_ID };
};

beforeEach(() => {
  store.state = {
    sessionPhaseRuns: {},
    selectedAgentId: {},
    currentSessionId: null,
    agentKindOverride: {},
    terminalTabs: {},
    terminalSessions: {},
    sessionGithub: {},
    mountGithub: {},
    mountRequests: {},
    workspaceIntegrations: {},
    sessionRequests: {},
    sessionOpenQuestions: {},
    sessionViewPrefs: {},
    getSessionViewPrefs: () => undefined,
    selectedProjectIds: {},
    getSelectedProjectIds: () => undefined,
    sessions: [],
    workspaces: [],
    projects: [],
    sessionBranches: {},
    sessionWorktrees: {},
    sessionWorktreeRecords: {},
    summarizerStatus: {},
    sessionProjectMounts: {},
    sessionActiveProject: {},
    githubStatus: null,
  };
});

const readFetchState = () =>
  sessionRequestFetchOf({
    state: store.state as Parameters<typeof sessionRequestFetchOf>[0]['state'],
    sessionId: SESSION_ID,
  }).state;

describe('the fetch state of a session', () => {
  const fetchableSession = () => {
    const session = createSession(SESSION_ID);
    store.state.sessions = [session];
    setProjectScope();
    store.state.sessionBranches = { [SESSION_ID]: 'ak/feat-thing' };
    store.state.sessionWorktrees = { [SESSION_ID]: ['/tmp/ws-worktree'] };
    store.state.githubStatus = { available: true };
    return session;
  };

  it('reports unknown while a fetchable session is still waiting on its first fetch', () => {
    fetchableSession();

    const fetchState = readFetchState();

    expect(fetchState).toBe('unknown');
  });

  it('reports known once that session fetch has landed', () => {
    fetchableSession();
    store.state.mountGithub = {
      [MOUNT_ID]: { pr: null, fetchedAt: '2026-08-04T10:00:00.000Z', failedAt: null },
    };

    const fetchState = readFetchState();

    expect(fetchState).toBe('known');
  });

  it('reports unreachable once every attempt for that session failed', () => {
    fetchableSession();
    store.state.mountGithub = {
      [MOUNT_ID]: { pr: null, fetchedAt: null, failedAt: '2026-08-04T10:00:00.000Z' },
    };

    const fetchState = readFetchState();

    expect(fetchState).toBe('unreachable');
  });

  it('reports known for a folder project, which never gets a pull request fetched', () => {
    const session = createSession(SESSION_ID);
    store.state.sessions = [session];
    setProjectScope({ kind: 'folder' });
    store.state.sessionBranches = { [SESSION_ID]: 'ak/feat-thing' };
    store.state.sessionWorktrees = { [SESSION_ID]: ['/tmp/ws-worktree'] };
    store.state.githubStatus = { available: true };

    const fetchState = readFetchState();

    expect(fetchState).toBe('known');
  });

  it('reports known for a mount with no branch, which the sweep skips', () => {
    fetchableSession();
    setProjectScope({ kind: 'folder' });
    store.state.sessionBranches = {};

    const fetchState = readFetchState();

    expect(fetchState).toBe('known');
  });
});
