import { act, renderHook } from '@testing-library/react';
import { listen, type EventCallback } from '@tauri-apps/api/event';
import type { MeetingRecorderSnapshot } from '@goodboy/types';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetStorySpies, storySpies, stubStoryInvoke } from '../../../../store/storyHarness';
import { useMeetingRecorder } from '.';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

const KEY = 'harborline-standup-2026-11-30';

type SetMicParams = {
  readonly isPaused: boolean;
};

const snapshotOf = (overrides: Partial<MeetingRecorderSnapshot>): MeetingRecorderSnapshot => ({
  state: 'idle',
  revision: 1,
  meetingKey: null,
  elapsedMs: 0,
  mic: 'off',
  system: 'off',
  failure: null,
  notice: null,
  engine: 'ready',
  segmentCount: 0,
  hasHeardCall: false,
  isCaptureAvailable: true,
  isMicPaused: false,
  pauseCause: null,
  leaveEndAt: null,
  leftAt: null,
  rejoinUntil: null,
  keepGoingUntil: null,
  ...overrides,
});

const handlers: EventCallback<unknown>[] = [];
const unlisten = vi.fn();

const emit = (snapshot: MeetingRecorderSnapshot): void => {
  for (const handler of handlers) {
    handler({ event: 'meeting-recorder-state', id: 1, payload: snapshot });
  }
};

const callsTo = (command: string): ReadonlyArray<unknown> =>
  storySpies.tauriInvoke.mock.calls.filter((call) => call[0] === command).map((call) => call[1]);

const settle = async (): Promise<void> => {
  await act(async () => {
    await Promise.resolve();
  });
};

beforeEach(() => {
  resetStorySpies();
  handlers.length = 0;
  unlisten.mockReset();
  Object.defineProperty(window, '__TAURI_INTERNALS__', { configurable: true, value: {} });
  vi.mocked(listen).mockImplementation(async (_name, handler) => {
    handlers.push(handler);
    return unlisten;
  });
  stubStoryInvoke({ meeting_recorder_state: () => snapshotOf({}) });
});

afterEach(() => {
  Reflect.deleteProperty(window, '__TAURI_INTERNALS__');
});

describe('useMeetingRecorder', () => {
  it('reads the state back from Rust when the window loads, so a reload still shows a recording', async () => {
    stubStoryInvoke({
      meeting_recorder_state: () =>
        snapshotOf({ state: 'recording', revision: 9, meetingKey: KEY, mic: 'capturing' }),
    });
    const { result } = renderHook(() => useMeetingRecorder());
    await settle();

    expect(result.current.snapshot?.state).toBe('recording');
    expect(result.current.snapshot?.meetingKey).toBe(KEY);
  });

  it('follows the state events Rust emits', async () => {
    const { result } = renderHook(() => useMeetingRecorder());
    await settle();

    act(() => emit(snapshotOf({ state: 'paused', revision: 4, meetingKey: KEY })));

    expect(result.current.snapshot?.state).toBe('paused');
  });

  it('drops a late event older than what it already shows', async () => {
    const { result } = renderHook(() => useMeetingRecorder());
    await settle();

    act(() => emit(snapshotOf({ state: 'recording', revision: 7, meetingKey: KEY })));
    act(() => emit(snapshotOf({ state: 'consenting', revision: 5, meetingKey: KEY })));

    expect(result.current.snapshot?.state).toBe('recording');
    expect(result.current.snapshot?.revision).toBe(7);
  });

  it('drops a slow state read that arrives after a newer event', async () => {
    let answer: (snapshot: MeetingRecorderSnapshot) => void = () => undefined;
    storySpies.tauriInvoke.mockImplementation(
      () =>
        new Promise((resolve) => {
          answer = resolve;
        }),
    );
    const { result } = renderHook(() => useMeetingRecorder());
    await settle();

    act(() => emit(snapshotOf({ state: 'recording', revision: 8, meetingKey: KEY })));
    await act(async () => {
      answer(snapshotOf({ state: 'idle', revision: 2 }));
      await Promise.resolve();
    });

    expect(result.current.snapshot?.state).toBe('recording');
  });

  it('starts with flat arguments and shows the snapshot the command returns', async () => {
    stubStoryInvoke({
      meeting_recorder_state: () => snapshotOf({}),
      meeting_recorder_start: () =>
        snapshotOf({ state: 'consenting', revision: 3, meetingKey: KEY }),
    });
    const { result } = renderHook(() => useMeetingRecorder());
    await settle();

    await act(async () => {
      await result.current.start({ meetingKey: KEY, hasConsent: false });
    });

    expect(callsTo('meeting_recorder_start')).toEqual([{ meetingKey: KEY, hasConsent: false }]);
    expect(result.current.snapshot?.state).toBe('consenting');
    expect(result.current.error).toBeNull();
  });

  it('pauses, resumes and stops the meeting it names', async () => {
    stubStoryInvoke({
      meeting_recorder_state: () => snapshotOf({}),
      meeting_recorder_pause: () => snapshotOf({ state: 'paused', revision: 5, meetingKey: KEY }),
      meeting_recorder_resume: () =>
        snapshotOf({ state: 'recording', revision: 6, meetingKey: KEY }),
      meeting_recorder_stop: () => snapshotOf({ state: 'idle', revision: 7 }),
    });
    const { result } = renderHook(() => useMeetingRecorder());
    await settle();

    await act(async () => result.current.pause({ meetingKey: KEY }));
    expect(result.current.snapshot?.state).toBe('paused');
    await act(async () => result.current.resume({ meetingKey: KEY }));
    expect(result.current.snapshot?.state).toBe('recording');
    await act(async () => result.current.stop({ meetingKey: KEY }));
    expect(result.current.snapshot?.state).toBe('idle');

    expect(callsTo('meeting_recorder_pause')).toEqual([{ meetingKey: KEY }]);
    expect(callsTo('meeting_recorder_resume')).toEqual([{ meetingKey: KEY }]);
    expect(callsTo('meeting_recorder_stop')).toEqual([{ meetingKey: KEY }]);
  });

  it('pauses and resumes my mic for the meeting it names, keeping the recording going', async () => {
    const recording = { state: 'recording', meetingKey: KEY, mic: 'capturing' } as const;
    stubStoryInvoke({
      meeting_recorder_state: () => snapshotOf({ ...recording, revision: 4 }),
      meeting_recorder_set_mic: ({ isPaused }: SetMicParams) =>
        snapshotOf({ ...recording, revision: isPaused ? 5 : 6, isMicPaused: isPaused }),
    });
    const { result } = renderHook(() => useMeetingRecorder());
    await settle();

    await act(async () => result.current.setMic({ meetingKey: KEY, isPaused: true }));
    expect(result.current.snapshot?.isMicPaused).toBe(true);
    expect(result.current.snapshot?.state).toBe('recording');
    await act(async () => result.current.setMic({ meetingKey: KEY, isPaused: false }));
    expect(result.current.snapshot?.isMicPaused).toBe(false);

    expect(callsTo('meeting_recorder_set_mic')).toEqual([
      { meetingKey: KEY, isPaused: true },
      { meetingKey: KEY, isPaused: false },
    ]);
  });

  it('keeps the mic as it was and shows the error when Pause me is refused', async () => {
    stubStoryInvoke({
      meeting_recorder_state: () =>
        snapshotOf({ state: 'recording', revision: 4, meetingKey: KEY, isMicPaused: false }),
      meeting_recorder_set_mic: () => {
        throw { kind: 'refused', message: 'the recorder is working on another meeting' };
      },
    });
    const { result } = renderHook(() => useMeetingRecorder());
    await settle();

    await act(async () =>
      result.current.setMic({ meetingKey: 'northwind-review-2026-12-01', isPaused: true }),
    );

    expect(result.current.snapshot?.isMicPaused).toBe(false);
    expect(result.current.error?.kind).toBe('refused');
  });

  it('keeps the old state and shows the error when a command is refused', async () => {
    stubStoryInvoke({
      meeting_recorder_state: () =>
        snapshotOf({ state: 'recording', revision: 4, meetingKey: KEY }),
      meeting_recorder_pause: () => {
        throw { kind: 'refused', message: 'the recorder is working on another meeting' };
      },
    });
    const { result } = renderHook(() => useMeetingRecorder());
    await settle();

    await act(async () => result.current.pause({ meetingKey: 'northwind-review-2026-12-01' }));

    expect(result.current.snapshot?.state).toBe('recording');
    expect(result.current.error?.kind).toBe('refused');
  });

  it('clears the error after the next command succeeds', async () => {
    let isFailing = true;
    stubStoryInvoke({
      meeting_recorder_state: () => snapshotOf({}),
      meeting_recorder_start: () => {
        if (isFailing) {
          throw { kind: 'engine_not_ready', message: 'the transcription model is not installed' };
        }
        return snapshotOf({ state: 'recording', revision: 3, meetingKey: KEY });
      },
    });
    const { result } = renderHook(() => useMeetingRecorder());
    await settle();

    await act(async () => result.current.start({ meetingKey: KEY, hasConsent: true }));
    expect(result.current.error?.kind).toBe('engine_not_ready');
    isFailing = false;
    await act(async () => result.current.start({ meetingKey: KEY, hasConsent: true }));

    expect(result.current.error).toBeNull();
    expect(result.current.snapshot?.state).toBe('recording');
  });

  it('shows a permission failure with the pane to open and opens that pane', async () => {
    stubStoryInvoke({
      meeting_recorder_state: () =>
        snapshotOf({
          state: 'failed',
          revision: 3,
          meetingKey: KEY,
          failure: {
            kind: 'permission-denied',
            message: 'Goodboy cannot use the microphone.',
            pane: 'microphone',
          },
        }),
      open_privacy_settings: () => null,
    });
    const { result } = renderHook(() => useMeetingRecorder());
    await settle();

    const pane = result.current.snapshot?.failure?.pane;
    expect(pane).toBe('microphone');
    await act(async () => {
      if (pane !== null && pane !== undefined) {
        await result.current.openSettings({ pane });
      }
    });

    expect(callsTo('open_privacy_settings')).toEqual([{ pane: 'microphone' }]);
  });

  it('stops listening when the window unmounts and ignores what arrives after', async () => {
    const { result, unmount } = renderHook(() => useMeetingRecorder());
    await settle();

    unmount();
    emit(snapshotOf({ state: 'recording', revision: 9, meetingKey: KEY }));

    expect(unlisten).toHaveBeenCalledTimes(1);
    expect(result.current.snapshot?.state).toBe('idle');
  });

  it('asks nothing of Rust outside the desktop app', async () => {
    Reflect.deleteProperty(window, '__TAURI_INTERNALS__');
    const { result } = renderHook(() => useMeetingRecorder());
    await settle();

    expect(callsTo('meeting_recorder_state')).toEqual([]);
    expect(result.current.snapshot).toBeNull();
  });
});
