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
  kind: 'offered',
  app: 'Zoom',
  startedAt: START,
  matchedTitle: null,
};

const LIVE: ChipFrame['view'] = {
  kind: 'transcribing',
  title: 'Harborline weekly sync',
  meetingKey: 'harborline-sync',
  phase: 'live',
  elapsedMs: 0,
  runningSince: START,
  callEnd: null,
  pauseCause: null,
  isMicPaused: false,
  micLine: null,
  keepGoingUntil: null,
  note: null,
  canReturn: false,
  line: null,
  pane: null,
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
    stubStoryInvoke({ calendar_chip_view: { view: OFFER, canClose: true } });
    render(<CallChipWindow />);
    await act(async () => undefined);

    screen.getByText('Call in Zoom');

    await emit({ view: LIVE, canClose: false });
    screen.getByText('Harborline weekly sync');
  });

  it('shows a close button on a running transcript and tells Rust to close, not the reducer', async () => {
    stubStoryInvoke({
      calendar_chip_view: { view: LIVE, canClose: true },
      calendar_chip_dismiss: null,
    });
    render(<CallChipWindow />);
    await act(async () => undefined);

    fireEvent.click(screen.getByRole('button', { name: 'Hide' }));
    await act(async () => undefined);

    expect(callsTo('calendar_chip_dismiss')).toEqual([undefined]);
    expect(callsTo('calendar_chip_act')).toEqual([]);
  });

  it('sends Rust the width and the height of the card it measured', async () => {
    stubStoryInvoke({
      calendar_chip_view: { view: LIVE, canClose: true },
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
    stubStoryInvoke({ calendar_chip_view: { view: LIVE, canClose: true } });
    expect(document.documentElement.dataset.window).toBeUndefined();
    render(<CallChipWindow />);
    await act(async () => undefined);

    expect(document.documentElement.dataset.window).toBe('call-chip');
  });

  it('shows no close button when Rust says the view cannot be closed', async () => {
    stubStoryInvoke({ calendar_chip_view: { view: LIVE, canClose: false } });
    render(<CallChipWindow />);
    await act(async () => undefined);

    expect(screen.queryByRole('button', { name: 'Hide' })).toBeNull();
  });

  it('takes the close button away when Rust says the view can no longer be closed', async () => {
    stubStoryInvoke({ calendar_chip_view: { view: LIVE, canClose: true } });
    render(<CallChipWindow />);
    await act(async () => undefined);
    screen.getByRole('button', { name: 'Hide' });

    await emit({ view: LIVE, canClose: false });

    expect(screen.queryByRole('button', { name: 'Hide' })).toBeNull();
  });

  it('says so on the chip when closing did not work', async () => {
    stubStoryInvoke({
      calendar_chip_view: { view: LIVE, canClose: true },
      calendar_chip_dismiss: () => {
        throw new Error('no');
      },
    });
    render(<CallChipWindow />);
    await act(async () => undefined);

    fireEvent.click(screen.getByRole('button', { name: 'Hide' }));
    await act(async () => undefined);

    screen.getByRole('alert');
  });
});
