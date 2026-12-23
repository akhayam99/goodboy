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
import { act, cleanup, fireEvent, renderHook } from '@testing-library/react';
import { aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  voiceTestKit,
  type StoryStore,
} from '../../../../store/storyHarness';
import { useCardEscape } from '../useCardEscape';
import { useListeningEscape } from '.';

const A = aSession({ goal: 'Refund the duplicate payout' });
const B = aSession({ goal: 'Retry the webhook in payments-api' });

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  stubStoryInvoke({ voice_listen_stop: () => null });
  store.setState({ sessions: [A, B], currentSessionId: A.id });
});

afterEach(() => {
  cleanup();
});

const escape = (): void => {
  act(() => {
    fireEvent.keyDown(window, { key: 'Escape', code: 'Escape' });
  });
};

const askToSend = async (): Promise<void> => {
  const kit = voiceTestKit({ store });
  await store.getState().startPlan({
    utterance: 'send it',
    ports: kit.ports,
    steps: [{ commandId: 'test.send', args: { sessionId: B.id } }],
  });
};

const listenOn = (): void => {
  act(() => {
    store.getState().voiceListenBegin({ token: 'token-1', windowLabel: 'main' });
    store.getState().voiceListenOpen({ token: 'token-1', listenId: 'voice-listen-1' });
  });
};

const cancelCard = (): void => {
  const plan = store.getState().voicePlan;
  if (plan !== null) {
    void store.getState().cancelPlan({ planId: plan.id });
  }
};

describe('Esc while the microphone is on', () => {
  it('cancels a card that waits first, even when listening was turned on after it', async () => {
    await askToSend();
    renderHook(() => useCardEscape({ onEscape: cancelCard, isActive: true, isBase: false }));
    renderHook(() => useListeningEscape());
    listenOn();

    escape();
    await vi.waitFor(() => expect(store.getState().voicePlan?.status).toBe('cancelled'));
    expect(store.getState().voiceListening).not.toBeNull();

    escape();
    expect(store.getState().voiceListening).toBeNull();
  });

  it('turns listening off when no card waits', () => {
    renderHook(() => useListeningEscape());
    listenOn();

    escape();

    expect(store.getState().voiceListening).toBeNull();
  });

  it('turns listening off while the person types in a field outside the card', async () => {
    await askToSend();
    const outside = document.createElement('textarea');
    document.body.append(outside);
    renderHook(() => useCardEscape({ onEscape: cancelCard, isActive: true, isBase: false }));
    renderHook(() => useListeningEscape());
    listenOn();
    act(() => outside.focus());

    escape();

    expect(store.getState().voiceListening).toBeNull();
    expect(store.getState().voicePlan?.status).toBe('needs');
    outside.remove();
  });
});
