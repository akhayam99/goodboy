import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { insertProject } from '@goodboy/db';
import { aProject } from '@goodboy/types/testing';
import {
  importStore,
  STORE_IMPORT_TIMEOUT_MS,
  storySpies,
  storySqlite,
  type StoryStore,
} from '../../storyHarness';
import { createFolderTurnKit } from './folderLease/testing/createFolderTurnKit';
import { summarizerQueues } from './turnHelpers';
import { writerWaiters } from './writerWaiters';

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

const ELSEWHERE = 'agent-elsewhere';
const START = new Date('2026-12-27T10:00:00.000Z');
const HOURS_LATER = new Date('2026-12-27T16:00:00.000Z');

describe('waiting to write in a folder', () => {
  it('no limit for a person', async () => {
    const agent = await kit.startAgent();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(START);
    kit.holders.set(kit.root, ELSEWHERE);
    const turn = kit.send(agent);
    await kit.untilWaiting(agent);

    vi.setSystemTime(HOURS_LATER);
    const asked = storySpies.acquireWriteSet.mock.calls.length;
    writerWaiters.wake();
    await vi.waitFor(() =>
      expect(storySpies.acquireWriteSet.mock.calls.length).toBeGreaterThan(asked),
    );

    expect(useAppStore.getState().agentWriterWait[agent.agentId]).toBeDefined();
    expect(kit.cancelled).toEqual([]);

    kit.freeFolder();
    await turn;
    expect(storySpies.runTurn).toHaveBeenCalledOnce();
  });

  it('gives up for a child of the Lead after 30 minutes, and leaves the line first', async () => {
    const agent = await kit.startAgent();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(START);
    kit.holders.set(kit.root, ELSEWHERE);
    const turn = kit.send({ ...agent, extra: { origin: 'delegation' } });
    await kit.untilWaiting(agent);

    vi.setSystemTime(HOURS_LATER);
    writerWaiters.wake();

    expect(await turn).toEqual({ blockedOverBudget: false, isWriterLeaseDenied: true });
    expect(kit.cancelled).toEqual([{ paths: [kit.root], holder: agent.agentId }]);
    expect(storySpies.runTurn).not.toHaveBeenCalled();
  });

  it('asks in line, for the whole set, on every ask', async () => {
    const agent = await kit.startAgent();
    kit.holders.set(kit.root, ELSEWHERE);
    const turn = kit.send(agent);
    await kit.untilWaiting(agent);
    kit.freeFolder();
    await turn;

    expect(storySpies.acquireWriteSet.mock.calls.length).toBeGreaterThan(1);
    for (const [asked] of storySpies.acquireWriteSet.mock.calls) {
      expect(asked).toEqual({ paths: [kit.root], holder: agent.agentId, isInLine: true });
    }
  });

  it('cancel leaves the line for every path', async () => {
    const inner = aProject({
      workspaceId: kit.workspace.id,
      name: 'ledger-core',
      rootPath: `${kit.root}/tools/ledger-core`,
      kind: 'folder',
    });
    await insertProject({ db: storySqlite(), project: inner });
    useAppStore.setState({ projects: [kit.project, inner] });
    const agent = await kit.startAgent();
    kit.holders.set(inner.rootPath, ELSEWHERE);
    const turn = kit.send(agent);
    await kit.untilWaiting(agent);

    expect(useAppStore.getState().cancelWriterWait({ agentId: agent.agentId })).toBe(true);
    await turn;

    expect(kit.cancelled).toEqual([{ paths: [kit.root, inner.rootPath], holder: agent.agentId }]);
    expect(useAppStore.getState().agentWriterWait[agent.agentId]).toBeUndefined();
    expect(storySpies.runTurn).not.toHaveBeenCalled();
  });

  it('Answer without editing leaves the line too', async () => {
    const agent = await kit.startAgent();
    kit.holders.set(kit.root, ELSEWHERE);
    const turn = kit.send(agent);
    await kit.untilWaiting(agent);

    useAppStore.getState().answerWithoutEditing({ agentId: agent.agentId });
    await turn;

    expect(kit.cancelled).toEqual([{ paths: [kit.root], holder: agent.agentId }]);
    expect(storySpies.runTurn).toHaveBeenCalledOnce();
  });

  it('frees a folder granted after Cancel', async () => {
    const agent = await kit.startAgent();
    kit.holders.set(kit.root, ELSEWHERE);
    const turn = kit.send(agent);
    await kit.untilWaiting(agent);
    const answer = storySpies.acquireWriteSet.getMockImplementation();
    storySpies.acquireWriteSet.mockImplementation(async (asked) => {
      useAppStore.getState().cancelWriterWait({ agentId: agent.agentId });
      kit.holders.clear();
      return (await answer?.(asked)) ?? Promise.reject(new Error('no registry'));
    });
    writerWaiters.wake();
    await turn;

    expect(kit.holders.size).toBe(0);
    expect(storySpies.runTurn).not.toHaveBeenCalled();
  });
});
