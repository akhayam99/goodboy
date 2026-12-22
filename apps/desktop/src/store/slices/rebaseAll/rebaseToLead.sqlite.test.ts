// @vitest-environment happy-dom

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
import type { AutoPhase } from '@goodboy/db';
import { insertAgent } from '@goodboy/db';
import { brandId, type AgentId, type MountId, type WorkspaceId } from '@goodboy/types';
import { aProject, aSession, nextProjectId } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  type StoryStore,
} from '../../storyHarness';
import {
  FIXTURE_ROOT,
  FIXTURE_SESSION,
  FIXTURE_TREE,
  aView,
} from '../../../features/auto/testing/autoViewFixtures';
import { registerWithdrawPort } from '../../../features/auto/withdrawPort';
import type { AppStore } from '../../store';
import type { HistoryRun } from '../history/types';
import { rebaseLeadKeyOf } from './rebaseLeadKeyOf';

const WORKSPACE = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const MOUNT = brandId<MountId>({ value: 'mount-ledger' });
const OTHER_MOUNT = brandId<MountId>({ value: 'mount-relay' });
const SPAWNED = brandId<AgentId>({ value: 'agent-auto-rebase' });
const LEDGER = nextProjectId();
const KEY = rebaseLeadKeyOf({ sessionId: FIXTURE_SESSION, mountIds: [MOUNT] });

let useAppStore: StoryStore;

type SpawnCall = Parameters<AppStore['spawnAgent']>;

const spawned: Array<SpawnCall> = [];

const conflictRun = (): HistoryRun => ({
  sessionId: FIXTURE_SESSION,
  mountId: MOUNT,
  origin: 'rebase',
  phase: 'stopped',
  planId: null,
  agentId: null,
  copyPath: null,
  stop: { reason: 'conflict', message: 'conflict', files: ['src/ledger.ts'], sha: 'a1' },
  result: null,
  backupRef: null,
  remoteSha: null,
  holder: null,
  progress: null,
  applied: null,
  identity: null,
  movedHead: null,
  threadShas: [],
  commitCount: 3,
  rebaseConflict: {
    ontoRef: 'origin/main',
    baseBranch: 'main',
    head: 'f00dcafe1234',
    autoAgentId: null,
  },
  updatedAt: 1,
});

type LeadParams = {
  readonly phase: AutoPhase | null;
};

const seed = async ({ phase }: LeadParams): Promise<void> => {
  const lead = await insertAgent(storySqlite(), {
    id: FIXTURE_ROOT,
    sessionId: FIXTURE_SESSION,
    ordinal: 0,
    name: 'Lead',
    status: 'running',
    kind: 'auto',
  });
  useAppStore.setState({
    sessions: [aSession({ id: FIXTURE_SESSION, workspaceId: WORKSPACE })],
    projects: [aProject({ id: LEDGER, workspaceId: WORKSPACE, name: 'ledger-core' })],
    sessionProjectMounts: {
      [FIXTURE_SESSION]: [
        {
          mountId: MOUNT,
          sessionId: FIXTURE_SESSION,
          projectId: LEDGER,
          mountName: 'ledger',
          worktreePath: '/w/ledger',
          lastWorktreePath: null,
          repoRoot: '/repos/ledger',
          branch: 'hl/ledger',
          baseBranch: 'main',
          parallelIndex: 0,
          isAttached: true,
          diskState: 'present',
          revision: 1,
        },
      ],
    },
    historyRuns: { [MOUNT]: conflictRun() },
    sessionPhaseRuns: { [FIXTURE_SESSION]: phase === null ? [] : [lead] },
    workWorkspaceId: WORKSPACE,
    workLeads:
      phase === null
        ? []
        : [
            {
              treeId: FIXTURE_TREE,
              sessionId: FIXTURE_SESSION,
              sessionGoal: 'HBL-417',
              projectId: String(LEDGER),
              branches: ['hl/ledger'],
              projectIds: [String(LEDGER)],
              places: [{ projectId: String(LEDGER), branch: 'hl/ledger' }],
              view: aView({ phase }),
            },
          ],
  });
};

const queue = () => useAppStore.getState().agentQueue[FIXTURE_ROOT] ?? [];

const autoAgentId = () => useAppStore.getState().historyRuns[MOUNT]?.rebaseConflict?.autoAgentId;

const resolve = () =>
  useAppStore
    .getState()
    .resolveRebaseWithAuto({ sessionId: FIXTURE_SESSION, mountIds: [MOUNT], hint: '' });

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  spawned.length = 0;
  useAppStore.setState({
    drainAgentQueue: vi.fn(async () => undefined),
    loadWorkLeads: vi.fn(async () => undefined),
    spawnAgent: vi.fn(async (...call: SpawnCall) => {
      spawned.push(call);
      call[1].onKickoffAccepted?.();
      return SPAWNED;
    }),
  });
  const db = await openStorySqlite();
  await db.execute(
    'INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES (?, ?, ?, 1, 1)',
    [WORKSPACE, 'Harborline', 'harborline'],
  );
  await db.execute(
    'INSERT INTO sessions (id, workspace_id, goal, state_kind, created_at, updated_at) VALUES (?, ?, ?, ?, 1, 1)',
    [FIXTURE_SESSION, WORKSPACE, 'HBL-417', 'idle'],
  );
});

describe('a rebase conflict in a session with a Lead', () => {
  it('goes to the resting Lead as one message and starts no tree', async () => {
    await seed({ phase: 'done' });

    await expect(resolve()).resolves.toEqual({ kind: 'sent', agentId: FIXTURE_ROOT });

    expect(spawned).toHaveLength(0);
    expect(queue()).toHaveLength(1);
    expect(queue()[0]?.content).toContain('ledger-core, branch hl/ledger, worktree /w/ledger');
    expect(useAppStore.getState().sentToLead[KEY]?.phase).toBe('sent');
    expect(autoAgentId()).toBe(FIXTURE_ROOT);
  });

  it('stays unhanded while the Lead holds the message for a finished branch', async () => {
    await seed({ phase: 'done' });
    useAppStore.setState({
      drainAgentQueue: vi.fn(async () => ({
        itemId: useAppStore.getState().sentToLead[KEY]?.messageId ?? '',
        delivery: { isDelivered: true, failure: null, isHeld: true },
      })),
    });

    await resolve();

    expect(useAppStore.getState().sentToLead[KEY]?.phase).toBe('waiting');
    expect(autoAgentId()).not.toBe(FIXTURE_ROOT);
  });

  it('is taken back by Undo: the message leaves the queue and the conflict asks again', async () => {
    await seed({ phase: 'done' });
    await resolve();

    await useAppStore.getState().undoSendToLead({ key: KEY });

    expect(queue()).toHaveLength(0);
    expect(useAppStore.getState().sentToLead[KEY]).toBeUndefined();
    expect(autoAgentId()).toBeNull();
    await expect(resolve()).resolves.toEqual({ kind: 'sent', agentId: FIXTURE_ROOT });
    expect(queue()).toHaveLength(1);
  });

  it('keeps the conflict handed when Undo comes after the Lead took the message', async () => {
    await seed({ phase: 'done' });
    await resolve();
    const withdraw = vi.fn(async () => ({ kind: 'delivered' as const }));
    registerWithdrawPort({ port: withdraw });
    useAppStore.setState((state) => ({
      agentQueue: {},
      workLeads: state.workLeads.map((lead) => ({
        ...lead,
        view: aView({
          pendingMessages: [
            {
              createdAt: 1,
              text: 'x',
              images: [],
              rowId: '41',
              joinKey: `user:queue:${useAppStore.getState().sentToLead[KEY]?.messageId ?? ''}`,
            },
          ],
        }),
      })),
    }));

    await useAppStore.getState().undoSendToLead({ key: KEY });

    expect(autoAgentId()).toBe(FIXTURE_ROOT);
  });

  it('shows the failure and leaves the conflict asking when the Lead stopped meanwhile', async () => {
    await seed({ phase: 'done' });
    let reads = 0;
    useAppStore.setState({
      loadWorkLeads: vi.fn(async () => {
        reads += 1;
        if (reads < 2) {
          return;
        }
        useAppStore.setState((state) => ({
          workLeads: state.workLeads.map((lead) => ({
            ...lead,
            view: aView({ phase: 'stopped' }),
          })),
        }));
      }),
    });

    await expect(resolve()).rejects.toThrow('Not delivered: the Lead stopped');

    expect(autoAgentId()).toBeNull();
    expect(queue()).toHaveLength(0);
    expect(useAppStore.getState().sentToLead[KEY]).toBeUndefined();
  });

  it('starts a tree only when the session has no open Lead', async () => {
    await seed({ phase: null });

    await expect(resolve()).resolves.toEqual({ kind: 'started', agentId: SPAWNED });

    expect(spawned).toHaveLength(1);
    expect(autoAgentId()).toBe(SPAWNED);
  });

  it('starts a tree when the only Lead has finished', async () => {
    await seed({ phase: 'finished' });

    await expect(resolve()).resolves.toEqual({ kind: 'started', agentId: SPAWNED });

    expect(spawned).toHaveLength(1);
    expect(queue()).toHaveLength(0);
  });

  it('keeps a second branch key apart', () => {
    expect(
      rebaseLeadKeyOf({ sessionId: FIXTURE_SESSION, mountIds: [MOUNT, OTHER_MOUNT] }),
    ).not.toBe(KEY);
  });
});
