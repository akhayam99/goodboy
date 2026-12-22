import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type AgentId } from '@goodboy/types';
import { aProject, aSession, aWorkspace } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../store/storyHarness';
import { aMountView } from '../session/testing/aMountView';
import { aProjectMountOf } from '../session/testing/aProjectMountOf';
import { actionRunKeyOf } from './actionRunKeyOf';

vi.mock('@goodboy/db', async () => (await import('../../store/storyHarness')).dbModuleMock());
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);

const WORKSPACE = aWorkspace();
const PROJECT = aProject({ workspaceId: WORKSPACE.id, name: 'ledger-core' });
const SESSION = aSession({ workspaceId: WORKSPACE.id });
const VIEW = aMountView({
  key: 'a',
  sessionId: SESSION.id,
  projectId: PROJECT.id,
  projectName: 'ledger-core',
  branch: 'feat/export',
});
const MOUNT = aProjectMountOf({ view: VIEW });

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  store.setState({
    workspaces: [WORKSPACE],
    projects: [PROJECT],
    sessions: [SESSION],
    sessionProjectMounts: { [SESSION.id]: [MOUNT] },
  });
});

describe('actionRunKeyOf', () => {
  it('gives the diff and the mount of one worktree the same key', () => {
    const state = store.getState();
    const diff = actionRunKeyOf({
      state,
      target: {
        kind: 'diff',
        sessionId: SESSION.id,
        worktreePath: MOUNT.worktreePath,
        status: null,
        remoteKind: null,
        patch: '',
        rebaseConflicts: 0,
      },
    });
    const mount = actionRunKeyOf({
      state,
      target: {
        kind: 'mount',
        sessionId: SESSION.id,
        mountId: MOUNT.mountId,
        status: null,
        remoteKind: null,
      },
    });
    expect(diff).not.toBeNull();
    expect(diff).toBe(mount);
  });

  it('keys a session and an agent', () => {
    const state = store.getState();
    expect(actionRunKeyOf({ state, target: { kind: 'session', sessionId: SESSION.id } })).toBe(
      `session:${SESSION.id}`,
    );
    const agentId = brandId<AgentId>({ value: 'agent-1' });
    expect(
      actionRunKeyOf({ state, target: { kind: 'agent', sessionId: SESSION.id, agentId } }),
    ).toBe(`agent:${SESSION.id}:agent-1`);
  });
});
