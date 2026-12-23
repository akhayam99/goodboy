// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { listen, type EventCallback } from '@tauri-apps/api/event';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetStorySpies, storySpies, stubStoryInvoke } from '../../../../store/storyHarness';
import type { ChipFrame } from '../callChipTypes';
import { CallChipWindow } from '.';

const START = Date.UTC(2026, 11, 1, 14, 5);

const OFFER: ChipFrame['view'] = {
  kind: 'card',
  tone: 'success',
  title: { kind: 'text', text: 'Call in Zoom' },
  line: { kind: 'since', at: START },
  lineClock: null,
  isLineWrapped: false,
  actions: [{ label: 'Transcribe call', action: { kind: 'transcribe' }, isPrimary: true }],
  close: { kind: 'hide' },
  pill: null,
};

const LIVE: ChipFrame['view'] = {
  kind: 'pill',
  meetingKey: 'harborline-sync',
  dot: 'live',
  text: null,
  clock: { elapsedMs: 754_000, runningSince: null },
  control: 'pause',
  mic: { isMuted: false, isDisabled: false },
  canStop: true,
  message: null,
};

const handlers: EventCallback<unknown>[] = [];

const callsTo = (command: string): ReadonlyArray<unknown> =>
  storySpies.tauriInvoke.mock.calls.filter((call) => call[0] === command).map((call) => call[1]);

const setTauri = (): void => {
  Object.defineProperty(window, '__TAURI_INTERNALS__', {
    configurable: true,
    value: {
      metadata: {
        currentWindow: { label: 'call-chip' },
        currentWebview: { label: 'call-chip', windowLabel: 'call-chip' },
      },
    },
  });
};

const emit = async (frame: ChipFrame): Promise<void> => {
  await act(async () => {
    for (const handler of handlers) {
      handler({ event: 'calendar-chip-view', id: 1, payload: frame });
    }
  });
};

const measured: Array<() => void> = [];

const measure = async (): Promise<void> => {
  await act(async () => {
    for (const notify of measured) {
      notify();
    }
  });
};

beforeEach(() => {
  resetStorySpies();
  handlers.length = 0;
  measured.length = 0;
  delete document.documentElement.dataset.window;
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(notify: () => void) {
        measured.push(notify);
      }
      observe = () => undefined;
      disconnect = () => undefined;
      unobserve = () => undefined;
    },
  );
  vi.mocked(listen).mockClear();
  vi.mocked(listen).mockImplementation(async (_name, handler) => {
    handlers.push(handler);
    return () => undefined;
  });
  setTauri();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(window, '__TAURI_INTERNALS__');
});

describe('the call chip window', () => {
  it('draws the frame it pulls on open and hears the next ones', async () => {
    stubStoryInvoke({
      calendar_chip_view: { view: OFFER, canClose: true, isDecisionClosed: false },
    });
    render(<CallChipWindow />);
    await act(async () => undefined);

    screen.getByText('Call in Zoom');

    await emit({ view: LIVE, canClose: false, isDecisionClosed: false });
    screen.getByText('12:34');
    expect(screen.queryByText('Call in Zoom')).toBeNull();
  });

  it('sends a press on a card action to Goodboy and the x of a card as its own action', async () => {
    stubStoryInvoke({
      calendar_chip_view: { view: OFFER, canClose: true, isDecisionClosed: false },
      calendar_chip_act: null,
    });
    render(<CallChipWindow />);
    await act(async () => undefined);

    fireEvent.click(screen.getByRole('button', { name: 'Transcribe call' }));
    fireEvent.click(screen.getByRole('button', { name: 'Hide' }));
    await act(async () => undefined);

    expect(callsTo('calendar_chip_act')).toEqual([
      { action: { kind: 'transcribe' } },
      { action: { kind: 'hide' } },
    ]);
    expect(callsTo('calendar_chip_dismiss')).toEqual([]);
  });

  it('keeps the corner Rust anchored when the card becomes a pill, and drops a late answer', async () => {
    let answer: (anchor: unknown) => void = () => undefined;
    stubStoryInvoke({
      calendar_chip_view: { view: OFFER, canClose: true, isDecisionClosed: false },
      calendar_chip_resize: () =>
        new Promise((resolve) => {
          answer = resolve;
        }),
    });
    const view = render(<CallChipWindow />);
    await act(async () => undefined);
    const frame = document.querySelector('[data-call-chip]')?.parentElement?.parentElement;
    expect(frame?.getAttribute('data-anchor')).toBe('left top');

    await measure();
    await act(async () => answer({ isRight: true, isBottom: true }));
    expect(frame?.getAttribute('data-anchor')).toBe('right bottom');

    await emit({ view: LIVE, canClose: true, isDecisionClosed: false });
    expect(frame?.getAttribute('data-anchor')).toBe('right bottom');

    await measure();
    view.unmount();
    await act(async () => answer({ isRight: false, isBottom: false }));
  });

  it('shows a close button on a running transcript and tells Rust to close, not the reducer', async () => {
    stubStoryInvoke({
      calendar_chip_view: { view: LIVE, canClose: true, isDecisionClosed: false },
      calendar_chip_dismiss: null,
    });
    render(<CallChipWindow />);
    await act(async () => undefined);

    fireEvent.click(screen.getByRole('button', { name: 'Hide' }));
    await act(async () => undefined);

    expect(callsTo('calendar_chip_dismiss')).toEqual([undefined]);
    expect(callsTo('calendar_chip_act')).toEqual([]);
  });

  it('draws the pill behind a card whose decision was closed, and the x of that pill closes again', async () => {
    const card: ChipFrame['view'] = {
      kind: 'card',
      tone: 'warning',
      title: { kind: 'text', text: "Your mic isn't heard" },
      line: { kind: 'text', text: 'Only the call is written' },
      lineClock: null,
      isLineWrapped: false,
      actions: [],
      close: { kind: 'dismiss' },
      pill: LIVE,
    };
    stubStoryInvoke({
      calendar_chip_view: { view: card, canClose: true, isDecisionClosed: false },
      calendar_chip_dismiss: null,
    });
    render(<CallChipWindow />);
    await act(async () => undefined);

    screen.getByText("Your mic isn't heard");
    expect(screen.queryByRole('button', { name: 'Stop transcript' })).toBeNull();

    await emit({ view: card, canClose: true, isDecisionClosed: true });

    expect(screen.queryByText("Your mic isn't heard")).toBeNull();
    screen.getByText('12:34');
    screen.getByRole('button', { name: 'Stop transcript' });
    screen.getByRole('button', { name: 'Pause transcript' });

    fireEvent.click(screen.getByRole('button', { name: 'Hide' }));
    await act(async () => undefined);

    expect(callsTo('calendar_chip_dismiss')).toEqual([undefined]);
  });

  it('sends Rust the width and the height of the card it measured', async () => {
    stubStoryInvoke({
      calendar_chip_view: { view: LIVE, canClose: true, isDecisionClosed: false },
      calendar_chip_resize: null,
    });
    render(<CallChipWindow />);
    await act(async () => undefined);
    const card = document.querySelector('[data-call-chip]')?.parentElement;
    if (card == null) {
      throw new Error('the card is not drawn');
    }
    vi.spyOn(card, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 212.5, 44));

    await measure();

    expect(callsTo('calendar_chip_resize')).toEqual([{ width: 212.5, height: 44 }]);
  });

  it('marks its page so only this window is see-through', async () => {
    stubStoryInvoke({
      calendar_chip_view: { view: LIVE, canClose: true, isDecisionClosed: false },
    });
    expect(document.documentElement.dataset.window).toBeUndefined();
    render(<CallChipWindow />);
    await act(async () => undefined);

    expect(document.documentElement.dataset.window).toBe('call-chip');
  });

  it('shows no close button when Rust says the view cannot be closed', async () => {
    stubStoryInvoke({
      calendar_chip_view: { view: LIVE, canClose: false, isDecisionClosed: false },
    });
    render(<CallChipWindow />);
    await act(async () => undefined);

    expect(screen.queryByRole('button', { name: 'Hide' })).toBeNull();
  });

  it('takes the close button away when Rust says the view can no longer be closed', async () => {
    stubStoryInvoke({
      calendar_chip_view: { view: LIVE, canClose: true, isDecisionClosed: false },
    });
    render(<CallChipWindow />);
    await act(async () => undefined);
    screen.getByRole('button', { name: 'Hide' });

    await emit({ view: LIVE, canClose: false, isDecisionClosed: false });

    expect(screen.queryByRole('button', { name: 'Hide' })).toBeNull();
  });

  it('says so on the chip when closing did not work, and the x of that card brings the pill back', async () => {
    stubStoryInvoke({
      calendar_chip_view: { view: LIVE, canClose: true, isDecisionClosed: false },
      calendar_chip_dismiss: () => {
        throw new Error('no');
      },
    });
    render(<CallChipWindow />);
    await act(async () => undefined);

    fireEvent.click(screen.getByRole('button', { name: 'Hide' }));
    await act(async () => undefined);

    screen.getByText("That didn't go through");
    screen.getByText('Press the button again.');

    fireEvent.click(screen.getByRole('button', { name: 'Hide' }));
    screen.getByText('12:34');
  });
});
