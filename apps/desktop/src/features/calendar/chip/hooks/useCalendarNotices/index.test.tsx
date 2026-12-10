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

import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStorySpies,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
} from '../../../../../store/storyHarness';
import { stillMotion } from '../../../../../__tests__/helpers/stillMotion';
import { ToastProvider } from '../../../../../shared/components/Toast';
import { useAwayAlertsStore } from '../../../../notifications/away/awayAlertsStore';
import { applyCallNotice } from '../../applyCallNotice';
import { useCallChipStore } from '../../callChipStore';
import { useCallNoticeStore } from '../../callNoticeStore';
import type { ChipCall } from '../../callChipTypes';
import { useCalendarNotices } from '.';

const MINUTE = 60_000;

const callOf = (id: string, over: Partial<ChipCall> = {}): ChipCall => ({
  id,
  title: `Harborline ${id}`,
  start: Date.now() + 4 * MINUTE,
  end: Date.now() + 34 * MINUTE,
  key: { sourceId: null, eventUid: id, occurrenceDate: 0 },
  link: 'https://meet.google.com/abc-defg-hij',
  isLinkTrusted: true,
  people: [],
  ...over,
});

const Mount = () => {
  useCalendarNotices({});
  return null;
};

const mount = () =>
  render(
    <ToastProvider>
      <Mount />
    </ToastProvider>,
  );

const alert = (call: ChipCall, moment: 'five-minutes' | 'one-minute') =>
  act(() => applyCallNotice({ input: { kind: 'alert', moment, call } }));

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  stillMotion();
  resetStorySpies();
  await resetStoryStore();
  stubStoryInvoke({ calendar_alerts_snooze: true });
  useCallNoticeStore.setState({ notices: [] });
  useCallChipStore.setState({ state: { kind: 'hidden' } });
  useAwayAlertsStore.setState({ isCallChipOn: true });
  vi.spyOn(document, 'hasFocus').mockReturnValue(true);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('useCalendarNotices', () => {
  it('shows a meeting with a link as a toast with Join call and Remind me in 5m', () => {
    mount();
    alert(callOf('sync'), 'five-minutes');

    screen.getByText('Harborline sync');
    screen.getByRole('button', { name: 'Join call' });
    screen.getByRole('button', { name: 'Remind me in 5m' });
  });

  it('shows a meeting without a link as a reminder with no Join call', () => {
    mount();
    alert(callOf('standup', { link: null }), 'five-minutes');

    screen.getByText('Harborline standup');
    expect(screen.queryByRole('button', { name: 'Join call' })).toBeNull();
    screen.getByRole('button', { name: 'Open event' });
  });

  it('updates the one card at the one minute moment instead of adding a second', () => {
    mount();
    const call = callOf('sync');
    alert(call, 'five-minutes');
    alert(call, 'one-minute');

    expect(screen.getAllByText('Harborline sync')).toHaveLength(1);
  });

  it('keeps the card until its cross is pressed, then forgets the notice', async () => {
    mount();
    alert(callOf('sync'), 'five-minutes');

    fireEvent.click(screen.getByRole('button', { name: 'Dismiss notification' }));

    await waitFor(() => expect(screen.queryByText('Harborline sync')).toBeNull());
    expect(useCallNoticeStore.getState().notices).toEqual([]);
  });

  it('shows nothing while another app is in front, and the notice waits', () => {
    vi.spyOn(document, 'hasFocus').mockReturnValue(false);
    mount();
    alert(callOf('sync'), 'five-minutes');

    expect(screen.queryByText('Harborline sync')).toBeNull();
    expect(useCallNoticeStore.getState().notices).toHaveLength(1);
  });

  it('shows nothing when the call chip setting is off', () => {
    useAwayAlertsStore.setState({ isCallChipOn: false });
    mount();
    alert(callOf('sync'), 'five-minutes');

    expect(screen.queryByText('Harborline sync')).toBeNull();
  });

  it('puts the one that starts first lowest', () => {
    mount();
    alert(callOf('late', { start: Date.now() + 5 * MINUTE }), 'five-minutes');
    alert(callOf('soon', { start: Date.now() + 2 * MINUTE }), 'five-minutes');

    const titles = [...document.querySelectorAll('[data-toast-calendar]')].map(
      (node) => node.textContent ?? '',
    );
    expect(titles[0]).toContain('late');
    expect(titles[1]).toContain('soon');
  });

  it('arms the snooze for five minutes and leaves the card on success', async () => {
    mount();
    alert(callOf('sync'), 'five-minutes');

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Remind me in 5m' }));
    });

    const snooze = storySpies.tauriInvoke.mock.calls.find(
      (call) => call[0] === 'calendar_alerts_snooze',
    );
    expect(snooze?.[1]).toMatchObject({ eventId: 'sync' });
    await waitFor(() => expect(screen.queryByText('Harborline sync')).toBeNull());
  });
});
