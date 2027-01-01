// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).dbLibModuleMock(),
);

import { listen } from '@tauri-apps/api/event';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../store/storyHarness';
import { harborline, seedColumn, sessionOf } from '../../workspace/testing/sessionColumn';
import { sendSequenceOf } from '../actions/sendSequence';
import { HEARTBEAT_MS } from './publishProjections';
import {
  HINT_RETRY_MS,
  PHONES_CHANGED_EVENT,
  startCompanionProjections,
} from './startCompanionProjections';

let useAppStore: StoryStore;
let stop: () => void = () => undefined;

const publish = vi.fn(() => ({ rejected: [] }));

const PHONE = {
  id: 'key-harborline',
  name: 'Harborline iPhone',
  pairedAt: '2026-11-20T10:00:00.000Z',
  lastSeen: null,
  liveSince: null,
  permissions: { canDecide: true, canMerge: false, canStart: false },
  hasMergeNotice: false,
};

type StartParams = {
  readonly priorPhoneCount: number;
};

const start = async ({ priorPhoneCount }: StartParams): Promise<void> => {
  stubStoryInvoke({
    bridge_publish: publish,
    bridge_link_hint: () => ({ priorPhoneCount, fault: null }),
  });
  stop = await startCompanionProjections();
  await vi.advanceTimersByTimeAsync(HEARTBEAT_MS * 3);
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  vi.useFakeTimers();
  Reflect.set(window, '__TAURI_INTERNALS__', {
    metadata: { currentWindow: { label: 'main' } },
  });
  await resetStoryStore();
  publish.mockClear();
  const session = sessionOf({ goal: 'Retry window' });
  seedColumn({ store: useAppStore, sessions: [session], questions: [], mounts: [] });
  useAppStore.setState({
    workspaces: [harborline],
  });
});

afterEach(() => {
  stop();
  stop = () => undefined;
  Reflect.deleteProperty(window, '__TAURI_INTERNALS__');
  vi.useRealTimers();
});

describe('what the Mac builds for a phone', () => {
  it('builds nothing while no phone was ever paired', async () => {
    await start({ priorPhoneCount: 0 });
    useAppStore.setState({ detectedEditors: [] });
    await vi.advanceTimersByTimeAsync(HEARTBEAT_MS * 3);

    expect(publish).not.toHaveBeenCalled();
  });

  it('publishes at launch for a phone that was paired before', async () => {
    await start({ priorPhoneCount: 1 });

    expect(publish).toHaveBeenCalled();
  });

  it('starts when the iPhone page opens and stops when it closes with no phone', async () => {
    await start({ priorPhoneCount: 0 });
    useAppStore.getState().setCompanionPageOpen({ isOpen: true });
    await vi.advanceTimersByTimeAsync(0);
    expect(publish).toHaveBeenCalled();

    useAppStore.getState().setCompanionPageOpen({ isOpen: false });
    publish.mockClear();
    await vi.advanceTimersByTimeAsync(HEARTBEAT_MS * 3);
    expect(publish).not.toHaveBeenCalled();
  });

  it('keeps going for a phone that paired on that page, and ends with the last phone', async () => {
    await start({ priorPhoneCount: 0 });
    useAppStore.getState().setCompanionPageOpen({ isOpen: true });
    useAppStore.setState({
      companionPhones: [PHONE],
      companionHint: { priorPhoneCount: 1, fault: null },
    });
    useAppStore.getState().setCompanionPageOpen({ isOpen: false });
    publish.mockClear();
    await vi.advanceTimersByTimeAsync(HEARTBEAT_MS * 2);
    expect(publish).toHaveBeenCalled();

    useAppStore.setState({
      companionPhones: [],
      companionHint: { priorPhoneCount: 0, fault: null },
    });
    publish.mockClear();
    await vi.advanceTimersByTimeAsync(HEARTBEAT_MS * 3);
    expect(publish).not.toHaveBeenCalled();
  });

  it('publishes for a phone paired from another window, and stops when it is removed there', async () => {
    let tellPhonesChanged = (): void => undefined;
    vi.mocked(listen).mockImplementation(async (event, handler) => {
      if (event === PHONES_CHANGED_EVENT) {
        tellPhonesChanged = () => handler({ event, id: 1, payload: undefined });
      }
      return () => undefined;
    });
    const bridge = { priorPhoneCount: 0, fault: null };
    stubStoryInvoke({ bridge_publish: publish, bridge_link_hint: () => ({ ...bridge }) });
    stop = await startCompanionProjections();
    await vi.advanceTimersByTimeAsync(HEARTBEAT_MS * 3);
    expect(publish).not.toHaveBeenCalled();

    bridge.priorPhoneCount = 1;
    tellPhonesChanged();
    await vi.advanceTimersByTimeAsync(HEARTBEAT_MS);
    expect(publish).toHaveBeenCalled();

    bridge.priorPhoneCount = 0;
    tellPhonesChanged();
    await vi.advanceTimersByTimeAsync(0);
    publish.mockClear();
    await vi.advanceTimersByTimeAsync(HEARTBEAT_MS * 3);
    expect(publish).not.toHaveBeenCalled();
  });

  it('keeps the send version of an agent when the iPhone page opens between a question and its answer', async () => {
    await start({ priorPhoneCount: 0 });
    const asked = sendSequenceOf({ agentId: 'agent-harborline' });
    useAppStore.getState().setCompanionPageOpen({ isOpen: true });
    await vi.advanceTimersByTimeAsync(HEARTBEAT_MS);

    expect(publish).toHaveBeenCalled();
    expect(sendSequenceOf({ agentId: 'agent-harborline' })).toBe(asked);
  });

  it('asks again when the first look at the phones fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    let asked = 0;
    stubStoryInvoke({
      bridge_publish: publish,
      bridge_link_hint: () => {
        asked += 1;
        if (asked === 1) {
          throw new Error('The bridge is busy');
        }
        return { priorPhoneCount: 1, fault: null };
      },
    });
    stop = await startCompanionProjections();
    await vi.advanceTimersByTimeAsync(0);
    expect(publish).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(HINT_RETRY_MS);

    expect(asked).toBe(2);
    expect(publish).toHaveBeenCalled();
  });
});
