// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  resolveArgsDouble,
  storySpies,
  stubStoryInvoke,
  voiceTestKit,
  type StoryStore,
} from '../../../../store/storyHarness';
import { useListeningWait } from '.';

const A = aSession({ goal: 'Refund the duplicate payout' });
const B = aSession({ goal: 'Retry the webhook in payments-api' });
const LISTEN = 'voice-listen-1';

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  stubStoryInvoke({ voice_listen_wait: () => null, voice_listen_stop: () => null });
  store.setState({ sessions: [A, B], currentSessionId: A.id });
});

afterEach(() => {
  cleanup();
});

const waits = (): ReadonlyArray<unknown> =>
  storySpies.tauriInvoke.mock.calls
    .filter((call) => call[0] === 'voice_listen_wait')
    .map((call) => call[1]);

const listenOn = (): void => {
  act(() => {
    store.getState().voiceListenBegin({ token: 'token-1', windowLabel: 'main' });
    store.getState().voiceListenOpen({ token: 'token-1', listenId: LISTEN });
  });
};

const working = {
  id: 'heard-1',
  captureId: null,
  said: 'show me the board',
  pendingWords: '',
  source: 'voice',
  language: 'en',
  verdict: 'working',
  error: null,
} as const;

const waitOf = (isWaiting: boolean) => ({ windowLabel: 'main', listenId: LISTEN, isWaiting });

describe('telling the engine that the person waits for Goodboy', () => {
  it('says nothing while it listens and nothing is in work', () => {
    renderHook(() => useListeningWait());
    listenOn();

    expect(waits()).toEqual([]);
  });

  it('says it waits while a phrase is worked on, and that it ended', () => {
    renderHook(() => useListeningWait());
    listenOn();

    act(() => store.getState().voiceShowHeard({ heard: working }));
    expect(waits()).toEqual([waitOf(true)]);

    act(() => store.getState().voiceShowHeard({ heard: { ...working, verdict: 'planned' } }));
    expect(waits()).toEqual([waitOf(true), waitOf(false)]);
  });

  it('waits while a confirm waits, and stops when it is answered', async () => {
    const kit = voiceTestKit({ store });
    renderHook(() => useListeningWait());
    listenOn();

    await act(async () => {
      await store.getState().startPlan({
        utterance: 'send it',
        ports: kit.ports,
        steps: [{ commandId: 'test.send', args: { sessionId: B.id } }],
      });
    });
    expect(store.getState().voicePlan?.status).toBe('needs');
    expect(waits().at(-1)).toEqual(waitOf(true));

    const plan = store.getState().voicePlan;
    await act(async () => {
      await store.getState().cancelPlan({ planId: plan?.id ?? '' });
    });
    expect(waits().at(-1)).toEqual(waitOf(false));
  });

  it('a choice that waits does not hold the microphone open', async () => {
    const kit = voiceTestKit({ store });
    const candidates = [A.id, B.id].map((id) => ({ label: id, detail: null, value: id }));
    const ports = {
      ...kit.ports,
      resolveArgs: resolveArgsDouble({
        names: {},
        ambiguous: { webhook: { question: 'Which session?', candidates } },
      }),
    };
    renderHook(() => useListeningWait());
    listenOn();

    await act(async () => {
      await store.getState().startPlan({
        utterance: 'mark the webhook',
        ports,
        steps: [{ commandId: 'test.mark', args: { sessionId: { spoken: 'webhook' } } }],
      });
    });

    expect(store.getState().voicePlan?.steps[0]?.pending?.kind).toBe('clarify');
    expect(waits().at(-1) ?? waitOf(false)).toEqual(waitOf(false));
  });

  it('tells a listening that starts while Goodboy already works', () => {
    renderHook(() => useListeningWait());
    act(() => store.getState().voiceShowHeard({ heard: working }));

    listenOn();

    expect(waits()).toEqual([waitOf(true)]);
  });

  it('says nothing once listening is off', () => {
    renderHook(() => useListeningWait());
    listenOn();
    act(() => store.getState().voiceListenEnd({ note: null }));

    act(() => store.getState().voiceShowHeard({ heard: working }));

    expect(waits()).toEqual([]);
  });
});
