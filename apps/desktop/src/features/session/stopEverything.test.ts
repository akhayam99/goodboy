import { beforeAll, describe, expect, it, vi } from 'vitest';
import { brandId, type AgentId, type SessionId } from '@goodboy/types';
import type { StopWorkResult } from '../../store/runtime/live-work/stopWork';
import { importStore, STORE_IMPORT_TIMEOUT_MS, type StoryStore } from '../../store/storyHarness';
import type { ResumeState } from './offerResume';
import { stopEverything } from './stopEverything';

const stopped = vi.hoisted(() => ({
  answers: new Map<string, ReadonlyArray<unknown>>(),
  calls: new Array<string>(),
}));

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('./stopAllRunningAgents', () => ({
  stopAllRunningAgents: async ({ sessionId }: { readonly sessionId: string }) => {
    stopped.calls.push(sessionId);
    const [next, ...rest] = stopped.answers.get(sessionId) ?? [];
    stopped.answers.set(sessionId, rest);
    return next;
  },
}));

const sessionId = (value: string): SessionId => brandId<SessionId>({ value });
const agentId = (value: string): AgentId => brandId<AgentId>({ value });

const resultOf = (ids: ReadonlyArray<string>, stillRunning = 0): StopWorkResult => ({
  stopped: ids.length,
  stillRunning,
  stoppedAgentIds: ids.map(agentId),
});

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

type UndoableParams = Parameters<ResumeState['undoable']>[0];

const world = () => {
  const offered: Array<UndoableParams> = [];
  const continueStoppedAgent = vi.fn(async () => undefined);
  useAppStore.setState({
    undoable: (params: UndoableParams) => {
      offered.push(params);
      return 'undo-1';
    },
    continueStoppedAgent,
    loadAutoTrees: async () => undefined,
    agentTurnState: {},
  });
  return { offered, continueStoppedAgent, getState: () => useAppStore.getState() };
};

const LEDGER = sessionId('session-ledger');
const RELAY = sessionId('session-relay');

const answers = (entries: ReadonlyArray<readonly [string, ReadonlyArray<StopWorkResult>]>) => {
  stopped.calls.length = 0;
  stopped.answers = new Map(entries);
};

describe('stopEverything', () => {
  it('stops each session once and offers one Continue for all of them', async () => {
    answers([
      [LEDGER, [resultOf(['lead', 'scout'])]],
      [RELAY, [resultOf(['reviewer'])]],
    ]);
    const { getState, offered, continueStoppedAgent } = world();

    const result = await stopEverything({
      getState,
      sessionIds: [LEDGER, RELAY],
      showToast: vi.fn(),
    });
    await offered[0]?.undo();

    expect(result).toEqual({ stopped: 3, stillRunning: 0 });
    expect(stopped.calls).toEqual([LEDGER, RELAY]);
    expect(offered[0]?.message).toBe('Stopped 3 agents');
    expect(continueStoppedAgent).toHaveBeenCalledWith({ sessionId: RELAY, agentId: 'reviewer' });
    expect(continueStoppedAgent).toHaveBeenCalledTimes(3);
  });

  it('says how many did not stop, and Retry stops the rest and continues all of them', async () => {
    answers([[LEDGER, [resultOf(['lead', 'scout'], 1), resultOf(['reviewer'])]]]);
    const { getState, offered, continueStoppedAgent } = world();
    const showToast = vi.fn();

    await stopEverything({ getState, sessionIds: [LEDGER], showToast });
    expect(offered).toEqual([]);
    expect(showToast).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'warning', message: 'Stopped 2. 1 is still running.' }),
    );

    showToast.mock.calls[0]?.[0].action.onClick();
    await vi.waitFor(() => expect(offered).toHaveLength(1));
    expect(offered[0]?.message).toBe('Stopped 3 agents');
    await offered[0]?.undo();
    expect(continueStoppedAgent).toHaveBeenCalledTimes(3);
  });

  it('offers no Continue when nothing was at work', async () => {
    answers([[LEDGER, [resultOf([])]]]);
    const { getState, offered } = world();
    const showToast = vi.fn();

    await stopEverything({ getState, sessionIds: [LEDGER], showToast });

    expect(offered).toEqual([]);
    expect(showToast).toHaveBeenCalledWith({ kind: 'info', message: 'No agent was at work' });
  });
});
