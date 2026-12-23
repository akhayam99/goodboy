// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { CallChip } from '.';
import type { TranscribeView } from '../callChipTranscribeTypes';
import type { ChipView } from '../callChipTypes';
import { chipFaceOf } from '../chipFaceOf';

const MINUTE = 60_000;
const START = new Date(2026, 10, 27, 10, 30).getTime();
const KEY = 'northwind-sync';
const MESSAGE = 'Heads up: I am transcribing this call.';

type Transcribing = Extract<TranscribeView, { kind: 'transcribing' }>;

const transcribing = (overrides: Partial<Transcribing>): Transcribing => ({
  kind: 'transcribing',
  meetingKey: KEY,
  phase: 'live',
  elapsedMs: 0,
  runningSince: START,
  callEnd: null,
  pauseCause: null,
  isMicPaused: false,
  reason: null,
  pane: null,
  noticeText: MESSAGE,
  heardAtMs: 0,
  ...overrides,
});

const COUNTDOWN: ChipView = {
  kind: 'countdown',
  title: 'Northwind sync',
  start: START,
  canJoin: true,
  canTranscribe: true,
  recording: null,
};

type RenderParams = {
  readonly view: ChipView;
  readonly now?: number;
  readonly canClose?: boolean;
};

const renderChip = ({ view, now = START, canClose = true }: RenderParams) => {
  const onAct = vi.fn();
  const onClose = vi.fn();
  const { container } = render(
    <CallChip
      face={chipFaceOf({ view, now })}
      now={now}
      canClose={canClose}
      onAct={onAct}
      onClose={onClose}
    />,
  );
  return { onAct, onClose, container };
};

const labels = (): ReadonlyArray<string> =>
  screen
    .getAllByRole('button')
    .map((button) => button.getAttribute('aria-label') ?? button.textContent ?? '');

const shapeOf = (container: HTMLElement): string | null =>
  container.querySelector('[data-call-chip]')?.getAttribute('data-call-chip') ?? null;

const writeText = vi.fn();

beforeEach(() => {
  writeText.mockReset();
  writeText.mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('CallChip, the cards before a call', () => {
  it('shows the meeting five minutes before with Join call and the x', () => {
    const { onAct, container } = renderChip({
      view: { kind: 'soon', title: 'Northwind sync', start: START, canJoin: true, recording: null },
      now: START - 5 * MINUTE,
    });

    expect(shapeOf(container)).toBe('card');
    screen.getByText('Northwind sync');
    screen.getByText('in 5 min');
    expect(labels()).toEqual(['Join call', 'Hide']);
    fireEvent.click(screen.getByRole('button', { name: 'Join call' }));
    expect(onAct).toHaveBeenLastCalledWith({ action: { kind: 'join' } });
    fireEvent.click(screen.getByRole('button', { name: 'Hide' }));
    expect(onAct).toHaveBeenLastCalledWith({ action: { kind: 'hide' } });
  });

  it('counts the last minute down, then says how long ago the call started', () => {
    renderChip({ view: COUNTDOWN, now: START - 42_000 });
    screen.getByText('in 42s');
    expect(labels()).toEqual(['Join call', 'Transcribe call', 'Hide']);
    expect(screen.getByRole('button', { name: 'Join call' }).getAttribute('data-variant')).toBe(
      'primary',
    );
    cleanup();

    renderChip({ view: COUNTDOWN, now: START + 2 * MINUTE });
    screen.getByText('Started 2 min ago');
  });

  it('shows no Join call for a meeting without a link, and fills Transcribe call instead', () => {
    const { onAct } = renderChip({ view: { ...COUNTDOWN, canJoin: false } });

    expect(labels()).toEqual(['Transcribe call', 'Hide']);
    fireEvent.click(screen.getByRole('button', { name: 'Transcribe call' }));
    expect(onAct).toHaveBeenLastCalledWith({ action: { kind: 'transcribe' } });
  });

  it('shows the host of a link never seen with Open link', () => {
    const { onAct } = renderChip({
      view: { kind: 'check-link', title: 'Northwind sync', host: 'calls.harborline.example' },
    });

    screen.getByText('calls.harborline.example');
    expect(labels()).toEqual(['Open link', 'Hide']);
    fireEvent.click(screen.getByRole('button', { name: 'Open link' }));
    expect(onAct).toHaveBeenLastCalledWith({ action: { kind: 'join' } });
  });

  it('offers the transcript of a heard event by its title and the app', () => {
    renderChip({
      view: {
        kind: 'offered',
        title: 'Northwind sync',
        app: 'Chrome',
        start: START,
        isOnCalendar: true,
        canJoin: false,
      },
    });

    screen.getByText('Northwind sync');
    screen.getByText('Call in Chrome');
    expect(labels()).toEqual(['Transcribe call', 'Hide']);
  });

  it('offers a call with no event by the app and the time it started', () => {
    renderChip({
      view: {
        kind: 'offered',
        title: 'Slack huddle, 10:30',
        app: 'Slack',
        start: START,
        isOnCalendar: false,
        canJoin: false,
      },
    });

    screen.getByText('Call in Slack');
    screen.getByText('since 10:30');
  });

  it('offers the transcript right after Join, before any app is heard', () => {
    renderChip({
      view: {
        kind: 'offered',
        title: 'Northwind sync',
        app: null,
        start: START,
        isOnCalendar: true,
        canJoin: false,
      },
      now: START + MINUTE,
    });

    screen.getByText('Northwind sync');
    screen.getByText('Started 1 min ago');
  });

  it('shows the next meeting over a running transcript, its line starting with the time', () => {
    renderChip({
      view: {
        kind: 'soon',
        title: 'Acme review',
        start: START + 5 * MINUTE,
        canJoin: true,
        recording: { elapsedMs: 41 * MINUTE, runningSince: null },
      },
    });

    screen.getByText('41:00');
    screen.getByText('in 5 min');
    expect(labels()).toEqual(['Join call', 'Hide']);
  });
});

describe('CallChip, the cards around a start', () => {
  it('shows the message once, with Copy message, Start transcribing and an x that cancels', async () => {
    const { onAct } = renderChip({
      view: { kind: 'notice', meetingKey: KEY, noticeText: MESSAGE },
    });

    screen.getByText('Tell the others first');
    screen.getByText(MESSAGE);
    expect(labels()).toEqual(['Hide', 'Copy message', 'Start transcribing']);
    fireEvent.click(screen.getByRole('button', { name: 'Copy message' }));
    await act(async () => undefined);
    expect(writeText).toHaveBeenCalledWith(MESSAGE);
    screen.getByRole('button', { name: 'Copied' });
    expect(onAct).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Start transcribing' }));
    expect(onAct).toHaveBeenLastCalledWith({
      action: { kind: 'recorder', op: 'start', meetingKey: KEY },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Hide' }));
    expect(onAct).toHaveBeenLastCalledWith({
      action: { kind: 'recorder', op: 'stop', meetingKey: KEY },
    });
  });

  it('says so in the line when the message could not be copied', async () => {
    writeText.mockRejectedValue(new Error('denied'));
    renderChip({ view: { kind: 'notice', meetingKey: KEY, noticeText: MESSAGE } });

    fireEvent.click(screen.getByRole('button', { name: 'Copy message' }));
    await act(async () => undefined);

    screen.getByText("Couldn't copy the message.");
  });

  it('shows the speech model download with its percent and only Cancel', () => {
    const { onAct } = renderChip({ view: { kind: 'model', percent: 42 } });

    screen.getByText('Getting the speech model');
    screen.getByText('42%');
    expect(labels()).toEqual(['Cancel']);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onAct).toHaveBeenLastCalledWith({ action: { kind: 'model-cancel' } });
  });

  it('says why a start failed, with Retry and the x', () => {
    const { onAct } = renderChip({
      view: {
        kind: 'fault',
        title: "Couldn't start transcribing",
        reason: 'The microphone went away.',
        retry: 'transcribe',
      },
    });

    screen.getByText("Couldn't start transcribing");
    screen.getByText('The microphone went away.');
    expect(labels()).toEqual(['Retry', 'Hide']);
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(onAct).toHaveBeenLastCalledWith({ action: { kind: 'transcribe' } });
    fireEvent.click(screen.getByRole('button', { name: 'Hide' }));
    expect(onAct).toHaveBeenLastCalledWith({ action: { kind: 'close-card' } });
  });

  it('retries the capture itself when the recorder failed', () => {
    const { onAct } = renderChip({
      view: transcribing({ phase: 'failed', reason: 'The microphone went away.' }),
    });

    screen.getByText('The microphone went away.');
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(onAct).toHaveBeenLastCalledWith({
      action: { kind: 'recorder', op: 'start', meetingKey: KEY },
    });
  });
});

describe('CallChip, the pill', () => {
  it('waits for the call with the words, stop and the x, and no pause', () => {
    const { container } = renderChip({ view: transcribing({ phase: 'waiting' }) });

    expect(shapeOf(container)).toBe('pill');
    screen.getByText('Waiting for the call');
    expect(screen.queryByRole('button', { name: 'Copy message' })).toBeNull();
    expect(labels()).not.toContain('Pause transcript');
    expect(labels()).toContain('Stop transcript');
    expect(labels()).toContain('Hide');
  });

  it('offers the message for the first sixty seconds, then is only the pill', async () => {
    renderChip({ view: transcribing({}), now: START + 20_000 });

    screen.getByText('Tell the others');
    fireEvent.click(screen.getByRole('button', { name: 'Copy message' }));
    await act(async () => undefined);
    expect(writeText).toHaveBeenCalledWith(MESSAGE);
    screen.getByText('Copied');
    expect(screen.queryByRole('button', { name: 'Copy message' })).toBeNull();
    cleanup();

    renderChip({ view: transcribing({}), now: START + 61_000 });
    expect(screen.queryByText('Tell the others')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Copy message' })).toBeNull();
  });

  it('counts the minute of the message from the moment the call is heard, not from the press', () => {
    renderChip({ view: transcribing({ heardAtMs: 50_000 }), now: START + 90_000 });
    screen.getByText('Tell the others');
    screen.getByRole('button', { name: 'Copy message' });
    cleanup();

    renderChip({ view: transcribing({ heardAtMs: 50_000 }), now: START + 111_000 });
    expect(screen.queryByRole('button', { name: 'Copy message' })).toBeNull();
  });

  it('shows a running transcript as the dot, the time, pause, stop and the x', () => {
    const { onAct, onClose, container } = renderChip({
      view: transcribing({}),
      now: START + 12 * MINUTE + 4_000,
    });

    expect(shapeOf(container)).toBe('pill');
    screen.getByText('12:04');
    screen.getByRole('status', { name: 'Transcribing' });
    expect(labels()).toEqual(['Mute mic', 'Pause transcript', 'Stop transcript', 'Hide']);
    fireEvent.click(screen.getByRole('button', { name: 'Pause transcript' }));
    expect(onAct).toHaveBeenLastCalledWith({
      action: { kind: 'recorder', op: 'pause', meetingKey: KEY },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Hide' }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('mutes and unmutes from the pill through the pause-me and resume-me ops', () => {
    const { onAct } = renderChip({ view: transcribing({}), now: START + MINUTE });

    fireEvent.click(screen.getByRole('button', { name: 'Mute mic' }));
    expect(onAct).toHaveBeenLastCalledWith({
      action: { kind: 'recorder', op: 'pause-me', meetingKey: KEY },
    });
    cleanup();
    const muted = renderChip({ view: transcribing({ isMicPaused: true }), now: START + MINUTE });

    expect(screen.queryByRole('button', { name: 'Mute mic' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Unmute mic' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Unmute mic' }));
    expect(muted.onAct).toHaveBeenLastCalledWith({
      action: { kind: 'recorder', op: 'resume-me', meetingKey: KEY },
    });
  });

  it('keeps the mic button in a paused pill, disabled, so the width holds', () => {
    renderChip({
      view: transcribing({ phase: 'paused', runningSince: null, isMicPaused: true }),
      now: START + MINUTE,
    });

    expect(labels()).toEqual(['Unmute mic', 'Resume transcript', 'Stop transcript', 'Hide']);
    expect(screen.getByRole('button', { name: 'Unmute mic' }).hasAttribute('disabled')).toBe(true);
  });

  it('draws no mic button while the pill waits for the call', () => {
    renderChip({ view: transcribing({ phase: 'waiting' }) });

    expect(labels()).not.toContain('Mute mic');
  });

  it('has no x when the window says a hidden pill would leave no indicator', () => {
    renderChip({ view: transcribing({}), now: START + 2 * MINUTE, canClose: false });

    expect(labels()).toEqual(['Mute mic', 'Pause transcript', 'Stop transcript']);
  });

  it('asks before stopping, stops on the second press, and goes back by itself after five seconds', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const { onAct } = renderChip({ view: transcribing({}), now: START + 2 * MINUTE });

    fireEvent.click(screen.getByRole('button', { name: 'Stop transcript' }));
    expect(onAct).not.toHaveBeenCalled();
    expect(labels()).toEqual(['Stop transcript', 'Keep going']);
    act(() => {
      vi.advanceTimersByTime(5_000);
    });
    expect(labels()).toEqual(['Mute mic', 'Pause transcript', 'Stop transcript', 'Hide']);

    fireEvent.click(screen.getByRole('button', { name: 'Stop transcript' }));
    fireEvent.click(screen.getByRole('button', { name: 'Keep going' }));
    expect(labels()).toEqual(['Mute mic', 'Pause transcript', 'Stop transcript', 'Hide']);
    expect(onAct).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Stop transcript' }));
    fireEvent.click(screen.getByRole('button', { name: 'Stop transcript' }));
    expect(onAct).toHaveBeenCalledExactlyOnceWith({
      action: { kind: 'recorder', op: 'stop', meetingKey: KEY },
    });
  });

  it('shows a transcript I paused with the paused dot, the time and resume', () => {
    const { onAct } = renderChip({
      view: transcribing({
        phase: 'paused',
        pauseCause: 'me',
        elapsedMs: 7 * MINUTE,
        runningSince: null,
      }),
    });

    screen.getByRole('status', { name: 'Paused' });
    screen.getByText('07:00');
    expect(labels()).toEqual(['Mute mic', 'Resume transcript', 'Stop transcript', 'Hide']);
    fireEvent.click(screen.getByRole('button', { name: 'Resume transcript' }));
    expect(onAct).toHaveBeenLastCalledWith({
      action: { kind: 'recorder', op: 'resume', meetingKey: KEY },
    });
  });

  it('says it is saving the transcript, with nothing to press but the x', () => {
    renderChip({ view: transcribing({ phase: 'writing' }) });

    screen.getByText('Saving the transcript');
    expect(labels()).toEqual(['Hide']);
  });
});

describe('CallChip, the cards during a transcript', () => {
  it('says I left the call and when it ends, with Keep going, Stop transcript and the x', () => {
    const { onAct, onClose } = renderChip({
      view: transcribing({
        phase: 'paused',
        pauseCause: 'left',
        callEnd: { reason: 'left', warnAt: START, stopAt: START + 4 * MINUTE + 12_000 },
      }),
    });

    screen.getByText('You left the call');
    screen.getByText('Stops in 4:12');
    expect(labels()).toEqual(['Keep going', 'Stop transcript', 'Hide']);
    fireEvent.click(screen.getByRole('button', { name: 'Keep going' }));
    expect(onAct).toHaveBeenLastCalledWith({ action: { kind: 'keep-going', meetingKey: KEY } });
    fireEvent.click(screen.getByRole('button', { name: 'Stop transcript' }));
    expect(onAct).toHaveBeenLastCalledWith({
      action: { kind: 'recorder', op: 'stop', meetingKey: KEY },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Hide' }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('says only Paused when the app that left cannot end the transcript', () => {
    renderChip({ view: transcribing({ phase: 'paused', pauseCause: 'left' }) });

    screen.getByText('Paused.');
  });

  it('says which side is not heard and opens the System Settings pane', () => {
    const { onAct } = renderChip({
      view: transcribing({ phase: 'call-only', pane: 'microphone' }),
    });
    screen.getByText("Your mic isn't heard");
    screen.getByText('Only the call is written');
    expect(labels()).toEqual(['Open System Settings', 'Hide']);
    fireEvent.click(screen.getByRole('button', { name: 'Open System Settings' }));
    expect(onAct).toHaveBeenLastCalledWith({
      action: { kind: 'open-settings', pane: 'microphone' },
    });
    cleanup();

    renderChip({ view: transcribing({ phase: 'mic-only', pane: 'screenRecording' }) });
    screen.getByText("The call isn't heard");
    screen.getByText('Only your mic is written');
  });

  it('counts down the automatic end with Keep going and Stop transcript, and no x', () => {
    const stopAt = START + 40 * MINUTE;
    renderChip({
      view: transcribing({ callEnd: { reason: 'over', warnAt: stopAt - MINUTE, stopAt } }),
      now: stopAt - 30_000,
    });

    screen.getByText('Ending in 0:30');
    screen.getByText('The meeting is over');
    expect(labels()).toEqual(['Keep going', 'Stop transcript']);
  });

  it('offers Resume transcript in place of Keep going when I paused it myself', () => {
    const stopAt = START + 40 * MINUTE;
    const { onAct } = renderChip({
      view: transcribing({
        phase: 'paused',
        pauseCause: 'me',
        runningSince: null,
        callEnd: { reason: 'no-line', warnAt: stopAt - MINUTE, stopAt },
      }),
      now: stopAt - 30_000,
    });

    expect(labels()).toEqual(['Resume transcript', 'Stop transcript']);
    fireEvent.click(screen.getByRole('button', { name: 'Resume transcript' }));
    expect(onAct).toHaveBeenLastCalledWith({
      action: { kind: 'recorder', op: 'resume', meetingKey: KEY },
    });
  });

  it('stays the pill until the warning starts', () => {
    const stopAt = START + 40 * MINUTE;
    const { container } = renderChip({
      view: transcribing({ callEnd: { reason: 'over', warnAt: stopAt - MINUTE, stopAt } }),
      now: stopAt - 2 * MINUTE,
    });

    expect(shapeOf(container)).toBe('pill');
  });

  it('says the transcript is saved, with the meeting, its minutes and Open meeting', () => {
    const { onAct } = renderChip({
      view: { kind: 'saved', title: 'Northwind sync', meetingKey: KEY, minutes: 42 },
    });

    screen.getByText('Transcript saved');
    screen.getByText('Northwind sync, 42 min');
    expect(labels()).toEqual(['Open meeting', 'Hide']);
    fireEvent.click(screen.getByRole('button', { name: 'Open meeting' }));
    expect(onAct).toHaveBeenLastCalledWith({ action: { kind: 'open-meeting', meetingKey: KEY } });
  });
});
