import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type AgentId, type SessionId } from '@goodboy/types';
import { anAgent } from '@goodboy/types/testing';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
const platform = vi.hoisted(() => ({ isBrowserOffered: true }));
vi.mock('../../../shared/platform/isOffered', () => ({
  isOffered: () => platform.isBrowserOffered,
}));

import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
  type StoryStore,
} from '../../storyHarness';

const SESSION = brandId<SessionId>({ value: 'session-1' });
const AGENT = brandId<AgentId>({ value: 'agent-1' });
const CLOSE = ['browser_saves_close', { args: { sessionId: SESSION } }];

let store: StoryStore;

const turn = {
  id: 'turn-1',
  agentId: AGENT,
  content: 'Stop, do not save.',
  attachments: [],
  override: undefined,
};

const closes = () =>
  storySpies.tauriInvoke.mock.calls.filter(([command]) => command === 'browser_saves_close');

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  platform.isBrowserOffered = true;
  await resetStoryStore();
  stubStoryInvoke({
    browser_saves_close: null,
    db_transaction: { status: 'committed', results: [] },
  });
  store.setState({
    sessionPhaseRuns: {
      [SESSION]: [anAgent({ id: AGENT, sessionId: SESSION, status: 'running' })],
    },
  });
});

describe('a message he writes to an agent at work', () => {
  it('closes the covered save when it enters the queue, not when it is delivered', async () => {
    const saved = store.getState().enqueueAgentMessage({ turn });

    expect(store.getState().agentQueue[AGENT]).toHaveLength(1);
    expect(closes()).toEqual([CLOSE]);
    await saved;
  });

  it.each([
    ['the Lead writes it', { turn, isFromApp: true }],
    ['the app wakes the agent', { turn: { ...turn, ownText: '' } }],
  ])('leaves the save alone when %s', async (_name, params) => {
    await store.getState().enqueueAgentMessage(params);

    expect(closes()).toEqual([]);
  });

  it('says nothing to the browser on a computer where no agent works in it', async () => {
    platform.isBrowserOffered = false;
    await store.getState().enqueueAgentMessage({ turn });

    expect(closes()).toEqual([]);
  });

  it('keeps the message and says so when the browser did not hear it', async () => {
    const reportError = vi.fn(async () => undefined);
    store.setState({ reportError });
    storySpies.tauriInvoke.mockRejectedValueOnce(new Error('gone'));
    await store.getState().enqueueAgentMessage({ turn });

    await vi.waitFor(() =>
      expect(reportError).toHaveBeenCalledWith(
        expect.objectContaining({ title: "Couldn't tell the browser about your message" }),
      ),
    );
    expect(store.getState().agentQueue[AGENT]).toHaveLength(1);
  });
});
