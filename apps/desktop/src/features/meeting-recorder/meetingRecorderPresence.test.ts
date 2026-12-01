import { listen, type EventCallback } from '@tauri-apps/api/event';
import type { CallPresenceSnapshot } from '@goodboy/types';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetStorySpies, storySpies, stubStoryInvoke } from '../../store/storyHarness';
import { meetingRecorderCommands } from './meetingRecorderCommands';
import { meetingRecorderEvents } from './meetingRecorderEvents';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);

const SLACK_CALL: CallPresenceSnapshot = {
  revision: 2,
  isWatching: true,
  families: [
    {
      family: 'slack',
      label: 'Slack',
      kind: 'app',
      phase: 'present',
      episode: 1,
      startedAtMs: 1_764_590_400_000,
      goneAtMs: null,
      isMeasured: false,
      canEndByPresence: false,
      canFollowMute: false,
    },
  ],
};

const handlers: EventCallback<unknown>[] = [];
const unlisten = vi.fn();

const callsTo = (command: string): ReadonlyArray<unknown> =>
  storySpies.tauriInvoke.mock.calls.filter((call) => call[0] === command).map((call) => call[1]);

beforeEach(() => {
  resetStorySpies();
  handlers.length = 0;
  unlisten.mockReset();
  vi.mocked(listen).mockClear();
  Object.defineProperty(window, '__TAURI_INTERNALS__', { configurable: true, value: {} });
  vi.mocked(listen).mockImplementation(async (_name, handler) => {
    handlers.push(handler);
    return unlisten;
  });
});

afterEach(() => {
  Reflect.deleteProperty(window, '__TAURI_INTERNALS__');
});

describe('call presence commands', () => {
  it('reads the presence snapshot the service holds', async () => {
    stubStoryInvoke({ call_presence_snapshot: () => SLACK_CALL });

    await expect(meetingRecorderCommands.presence()).resolves.toEqual(SLACK_CALL);

    expect(callsTo('call_presence_snapshot')).toEqual([undefined]);
  });

  it('answers an idle snapshot with no family by default', async () => {
    await expect(meetingRecorderCommands.presence()).resolves.toEqual({
      revision: 0,
      isWatching: false,
      families: [],
    });
  });

  it('answers an idle snapshot to a watch switch by default', async () => {
    await expect(meetingRecorderCommands.watchPresence({ isWatching: true })).resolves.toEqual({
      revision: 0,
      isWatching: false,
      families: [],
    });
  });

  it('turns the watch on and off with one flat argument', async () => {
    stubStoryInvoke({ call_presence_watch: () => SLACK_CALL });

    await meetingRecorderCommands.watchPresence({ isWatching: true });
    await meetingRecorderCommands.watchPresence({ isWatching: false });

    expect(callsTo('call_presence_watch')).toEqual([{ isWatching: true }, { isWatching: false }]);
  });
});

describe('call presence events', () => {
  it('hands every call-presence payload to the listener', async () => {
    const onSnapshot = vi.fn();
    await meetingRecorderEvents.presences({ onSnapshot });

    for (const handler of handlers) {
      handler({ event: 'call-presence', id: 1, payload: SLACK_CALL });
    }

    expect(vi.mocked(listen).mock.calls.map((call) => call[0])).toEqual(['call-presence']);
    expect(onSnapshot).toHaveBeenCalledWith(SLACK_CALL);
  });

  it('returns the unlisten function so a window can stop listening', async () => {
    const stop = await meetingRecorderEvents.presences({ onSnapshot: vi.fn() });

    stop();

    expect(unlisten).toHaveBeenCalledTimes(1);
  });

  it('listens to nothing outside the desktop app', async () => {
    Reflect.deleteProperty(window, '__TAURI_INTERNALS__');

    const stop = await meetingRecorderEvents.presences({ onSnapshot: vi.fn() });
    stop();

    expect(listen).not.toHaveBeenCalled();
  });
});
