// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () =>
  (await import('../../../../../store/storyHarness')).dbModuleMock(),
);
vi.mock('../../../../../shared/lib/db', async () =>
  (await import('../../../../../store/storyHarness')).dbLibModuleMock(),
);

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  voiceTestKit,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { VOICE_CONFIRM } from '../../../../commands/map/voiceConfirm';
import { CONFIRM_EXPIRED } from '../../../confirmExpired';
import { CONFIRM_IDLE_MS } from '../../../confirmIdleMs';
import { warmVoiceCard } from '../../../testing/warmVoiceCard';
import { ListenLine } from '../../AssistantPane/ListenLine';
import { VoiceCardHost } from '.';

const A = aSession({ goal: 'Refund the duplicate payout' });

let store: StoryStore;
let kit: ReturnType<typeof voiceTestKit>;

beforeAll(async () => {
  store = await importStore();
  await warmVoiceCard();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
  await resetStoryStore();
  store.setState({ sessions: [A], currentSessionId: A.id, currentWorkspaceId: A.workspaceId });
  kit = voiceTestKit({ store, extra: [VOICE_CONFIRM] });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const card = (): HTMLElement | null =>
  document.querySelector<HTMLElement>('[data-voice-card="float"]');

const buttons = (): ReadonlyArray<string | null> =>
  Array.from(card()?.querySelectorAll('button') ?? []).map((button) =>
    button.getAttribute('aria-label'),
  );

const pass = (ms: number): Promise<void> =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });

const askToSend = async (): Promise<void> => {
  render(<VoiceCardHost />);
  await act(async () => {
    await store.getState().startPlan({
      utterance: 'send',
      ports: kit.ports,
      steps: [{ commandId: 'test.send', args: { sessionId: A.id } }],
    });
  });
  expect(card()?.dataset.voiceCardKind).toBe('confirm');
};

const sleepPastTheWait = (): void => {
  vi.setSystemTime(Date.now() + CONFIRM_IDLE_MS + 1);
};

const expectExpiredLine = (): void => {
  expect(kit.log).toEqual([]);
  expect(card()?.textContent).toBe(CONFIRM_EXPIRED);
  expect(buttons()).toEqual(['Close']);
};

describe('a confirm on the card that nobody answers', () => {
  it('expires by itself after two minutes, says so in one line, then goes', async () => {
    await askToSend();

    await pass(CONFIRM_IDLE_MS - 1);
    expect(card()?.dataset.voiceCardKind).toBe('confirm');
    await pass(1);

    expectExpiredLine();
    expect(store.getState().voicePlan?.status).toBe('cancelled');
    await pass(6_100);
    expect(card()).toBeNull();
  });

  it('says that it expired when the button is pressed too late', async () => {
    await askToSend();
    sleepPastTheWait();

    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    await pass(0);

    expectExpiredLine();
  });

  it.each(['yes', 'send'])('says that it expired when "%s" is said too late', async (text) => {
    await askToSend();
    sleepPastTheWait();

    await act(async () => {
      await store
        .getState()
        .submitUtterance({ text, language: 'en', source: 'voice', ports: kit.ports });
    });

    expectExpiredLine();
  });

  it('leaves the line to the expired step when the chat is open', async () => {
    render(<ListenLine />);
    await askToSend();

    await pass(CONFIRM_IDLE_MS);

    expect(document.querySelector('[data-listen-note]')).toBeNull();
  });
});
