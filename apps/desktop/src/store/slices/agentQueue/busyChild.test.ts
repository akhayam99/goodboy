// @vitest-environment node
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type AgentId, type IsoDateTime, type SessionId } from '@goodboy/types';
import { anAgent } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../storyHarness';

const { countUserTextEvents, listAgentQueuedMessages, saveAgentQueuedMessages } = vi.hoisted(
  () => ({
    countUserTextEvents: vi.fn(async (_params: { readonly deliveryId?: string }) => 0),
    listAgentQueuedMessages: vi.fn(async (): Promise<ReadonlyArray<unknown>> => []),
    saveAgentQueuedMessages: vi.fn(
      async (_params: { readonly messages: ReadonlyArray<{ readonly id: string }> }) => undefined,
    ),
  }),
);

vi.mock('@goodboy/db', async () =>
  (await import('../../storyHarness')).dbModuleMock({
    countUserTextEvents,
    listAgentQueuedMessages,
    saveAgentQueuedMessages,
  }),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).dbLibModuleMock(),
);
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);

const SESSION_ID = brandId<SessionId>({ value: 'session-harborline' });
const AGENT_ID = brandId<AgentId>({ value: 'agent-implementer' });
const IDLE_SINCE = brandId<IsoDateTime>({ value: '2026-11-02T14:00:00.000Z' });

type SendParams = {
  readonly content: string;
  readonly deliveryId?: string;
  readonly onStarted?: () => void;
};

type TurnParams = {
  readonly id: string;
  readonly content: string;
};

let store: StoryStore;
let isChildBusy: boolean;
const delivered: Array<string> = [];
const reportError = vi.fn(async () => undefined);

const sendTurn = vi.fn(async (params: SendParams) => {
  if (isChildBusy) {
    return { blockedOverBudget: false, isChildBusy: true };
  }
  delivered.push(params.content);
  params.onStarted?.();
  return { blockedOverBudget: false };
});

const turnOf = ({ id, content }: TurnParams) => ({
  id,
  agentId: AGENT_ID,
  content,
  attachments: [],
  override: undefined,
});

const queue = () => store.getState().agentQueue[AGENT_ID] ?? [];

const drain = () => store.getState().drainAgentQueue({ sessionId: SESSION_ID, agentId: AGENT_ID });

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  countUserTextEvents.mockReset().mockResolvedValue(0);
  listAgentQueuedMessages.mockReset().mockResolvedValue([]);
  saveAgentQueuedMessages.mockClear();
  sendTurn.mockClear();
  reportError.mockClear();
  delivered.length = 0;
  isChildBusy = true;
  store.setState({
    agentQueue: {},
    agentTurnState: { [AGENT_ID]: { kind: 'idle', lastActivityAt: IDLE_SINCE } },
    sessionPhaseRuns: {
      [SESSION_ID]: [anAgent({ id: AGENT_ID, sessionId: SESSION_ID, status: 'pending' })],
    },
    sendTurn,
    reportError,
  });
});

describe('a message to a child that is still working for the Lead', () => {
  it('waits in the queue as a plain queued row, with no refusal and no toast', async () => {
    const delivery = await store.getState().sendAgentMessage({
      sessionId: SESSION_ID,
      turn: turnOf({ id: 'm1', content: 'Also read the notify-relay callers' }),
    });

    expect(delivery).toMatchObject({ isDelivered: true, isQueued: true, failure: null });
    expect(queue()).toHaveLength(1);
    expect(queue()[0]).toMatchObject({ id: 'm1', status: 'queued', isDirect: false });
    expect(queue()[0]?.hold).toBeUndefined();
    expect(reportError).not.toHaveBeenCalled();
  });

  it('goes out once when the turn ends, and the queue empties', async () => {
    await store.getState().sendAgentMessage({
      sessionId: SESSION_ID,
      turn: turnOf({ id: 'm1', content: 'Also read the notify-relay callers' }),
    });
    isChildBusy = false;

    await drain();
    await drain();

    expect(delivered).toEqual(['Also read the notify-relay callers']);
    expect(queue()).toHaveLength(0);
  });

  it('keeps the order of two waiting messages', async () => {
    await store.getState().sendAgentMessage({
      sessionId: SESSION_ID,
      turn: turnOf({ id: 'm1', content: 'First note' }),
    });
    await store.getState().sendAgentMessage({
      sessionId: SESSION_ID,
      turn: turnOf({ id: 'm2', content: 'Second note' }),
    });
    expect(queue().map((item) => item.id)).toEqual(['m1', 'm2']);
    isChildBusy = false;

    await drain();
    await drain();

    expect(delivered).toEqual(['First note', 'Second note']);
  });

  it('is gone for good once you cancel it before the turn ends', async () => {
    await store.getState().sendAgentMessage({
      sessionId: SESSION_ID,
      turn: turnOf({ id: 'm1', content: 'Never mind this' }),
    });

    const isRemoved = await store
      .getState()
      .removeQueuedMessage({ sessionId: SESSION_ID, agentId: AGENT_ID, itemId: 'm1' });
    isChildBusy = false;
    await drain();

    expect(isRemoved).toBe(true);
    expect(delivered).toEqual([]);
    expect(saveAgentQueuedMessages.mock.calls.at(-1)?.[0].messages).toEqual([]);
  });

  it('is saved with the other queued sends, so a reload keeps it', async () => {
    await store.getState().sendAgentMessage({
      sessionId: SESSION_ID,
      turn: turnOf({ id: 'm1', content: 'Keep me across a reload' }),
    });

    expect(saveAgentQueuedMessages.mock.calls.at(-1)?.[0].messages.map((m) => m.id)).toEqual([
      'm1',
    ]);
  });

  it('goes out by itself a moment later when no turn change comes', async () => {
    vi.useFakeTimers();
    try {
      await store.getState().sendAgentMessage({
        sessionId: SESSION_ID,
        turn: turnOf({ id: 'm1', content: 'Do not get stuck' }),
      });
      isChildBusy = false;

      await vi.advanceTimersByTimeAsync(3_100);

      expect(delivered).toEqual(['Do not get stuck']);
      expect(queue()).toHaveLength(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('retries a bounded number of times and then waits for the next turn change', async () => {
    vi.useFakeTimers();
    try {
      await store.getState().sendAgentMessage({
        sessionId: SESSION_ID,
        turn: turnOf({ id: 'm2', content: 'Still busy' }),
      });

      await vi.advanceTimersByTimeAsync(60_000);

      const calls = sendTurn.mock.calls.length;
      expect(calls).toBeGreaterThan(1);
      expect(calls).toBeLessThanOrEqual(4);
      await vi.advanceTimersByTimeAsync(60_000);
      expect(sendTurn).toHaveBeenCalledTimes(calls);
      expect(queue().map((item) => item.id)).toEqual(['m2']);
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps the written order of messages that share a millisecond', async () => {
    vi.useFakeTimers({ now: new Date('2026-11-02T14:05:00.000Z') });
    try {
      for (const id of ['m1', 'm2', 'm3']) {
        await store.getState().sendAgentMessage({
          sessionId: SESSION_ID,
          turn: turnOf({ id, content: `note ${id}` }),
        });
      }
      expect(new Set(queue().map((item) => item.createdAt)).size).toBe(1);
      expect(queue().map((item) => item.id)).toEqual(['m1', 'm2', 'm3']);
      isChildBusy = false;

      await drain();
      await drain();
      await drain();

      expect(delivered).toEqual(['note m1', 'note m2', 'note m3']);
    } finally {
      vi.useRealTimers();
    }
  });

  it('drains at once when the child finished while the answer was still pending', async () => {
    vi.useFakeTimers();
    try {
      sendTurn.mockImplementationOnce(async () => {
        await drain();
        isChildBusy = false;
        return { blockedOverBudget: false, isChildBusy: true };
      });

      await store.getState().sendAgentMessage({
        sessionId: SESSION_ID,
        turn: turnOf({ id: 'race-1', content: 'Sent as the turn ended' }),
      });
      await vi.advanceTimersByTimeAsync(10);

      expect(delivered).toEqual(['Sent as the turn ended']);
      expect(queue()).toHaveLength(0);
    } finally {
      vi.useRealTimers();
    }
  });
});
