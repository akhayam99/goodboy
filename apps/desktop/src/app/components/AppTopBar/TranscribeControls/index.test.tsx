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

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { MeetingRecorderSnapshot } from '@goodboy/types';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStorySpies,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
} from '../../../../store/storyHarness';
import { TranscribeControls } from '.';

const KEY = 'harborline-sync';

const snapshotOf = (overrides: Partial<MeetingRecorderSnapshot>): MeetingRecorderSnapshot => ({
  state: 'recording',
  revision: 3,
  meetingKey: KEY,
  elapsedMs: 61_000,
  mic: 'capturing',
  system: 'capturing',
  failure: null,
  notice: null,
  engine: 'ready',
  segmentCount: 2,
  hasHeardCall: true,
  isCaptureAvailable: true,
  isMicPaused: false,
  pauseCause: null,
  leaveEndAt: null,
  leftAt: null,
  rejoinUntil: null,
  keepGoingUntil: null,
  ...overrides,
});

const callsTo = (command: string): ReadonlyArray<unknown> =>
  storySpies.tauriInvoke.mock.calls.filter((call) => call[0] === command).map((call) => call[1]);

const mount = async (snapshot: MeetingRecorderSnapshot) => {
  stubStoryInvoke({ meeting_recorder_state: snapshot, calendar_chip_act: null });
  render(<TranscribeControls />);
  await act(async () => undefined);
};

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  resetStorySpies();
  await resetStoryStore();
  Object.defineProperty(window, '__TAURI_INTERNALS__', {
    configurable: true,
    value: {
      metadata: {
        currentWindow: { label: 'main' },
        currentWebview: { label: 'main', windowLabel: 'main' },
      },
    },
  });
});

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(window, '__TAURI_INTERNALS__');
});

describe('the transcript controls in the app header', () => {
  it('shows nothing while no transcript runs', async () => {
    await mount(snapshotOf({ state: 'idle', meetingKey: null }));

    expect(screen.queryByRole('group', { name: 'Transcript' })).toBeNull();
  });

  it('offers Pause transcript and Stop transcript while it runs, and pauses through the chip action', async () => {
    await mount(snapshotOf({}));

    expect(screen.queryByRole('button', { name: 'Resume transcript' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Pause transcript' }));
    await act(async () => undefined);

    expect(callsTo('calendar_chip_act')).toEqual([
      { action: { kind: 'recorder', op: 'pause', meetingKey: KEY } },
    ]);
  });

  it('offers Resume transcript and Stop transcript after my own pause', async () => {
    await mount(snapshotOf({ state: 'paused', pauseCause: 'me' }));

    expect(screen.queryByRole('button', { name: 'Pause transcript' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Resume transcript' }));
    await act(async () => undefined);

    expect(callsTo('calendar_chip_act')).toEqual([
      { action: { kind: 'recorder', op: 'resume', meetingKey: KEY } },
    ]);
  });

  it('offers Pause me next to Pause transcript, and Pause me never stops the call', async () => {
    await mount(snapshotOf({}));

    fireEvent.click(screen.getByRole('button', { name: 'Pause me' }));
    await act(async () => undefined);

    expect(callsTo('calendar_chip_act')).toEqual([
      { action: { kind: 'recorder', op: 'pause-me', meetingKey: KEY } },
    ]);
    screen.getByRole('button', { name: 'Pause transcript' });
  });

  it('offers Resume me, and not Pause me, while my mic is paused, even after a pause of the transcript', async () => {
    await mount(snapshotOf({ isMicPaused: true }));
    expect(screen.queryByRole('button', { name: 'Pause me' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Resume me' }));
    await act(async () => undefined);
    expect(callsTo('calendar_chip_act')).toEqual([
      { action: { kind: 'recorder', op: 'resume-me', meetingKey: KEY } },
    ]);
    cleanup();

    await mount(snapshotOf({ state: 'paused', pauseCause: 'me', isMicPaused: true }));
    screen.getByRole('button', { name: 'Resume me' });
    expect(screen.queryByRole('button', { name: 'Pause me' })).toBeNull();
  });

  it('stops without a confirm and offers no delete', async () => {
    await mount(snapshotOf({}));

    fireEvent.click(screen.getByRole('button', { name: 'Stop transcript' }));
    await act(async () => undefined);

    expect(callsTo('calendar_chip_act')).toEqual([
      { action: { kind: 'recorder', op: 'stop', meetingKey: KEY } },
    ]);
    expect(screen.queryByRole('button', { name: /delete/i })).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('offers Keep going and Stop transcript, and no Resume, after I left the call', async () => {
    await mount(
      snapshotOf({ state: 'paused', pauseCause: 'left', leftAt: 1_000, leaveEndAt: 121_000 }),
    );

    screen.getByText('You left the call. I paused.');
    expect(screen.queryByRole('button', { name: 'Resume transcript' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Pause transcript' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Keep going' }));
    await act(async () => undefined);

    expect(callsTo('calendar_chip_act')).toEqual([
      { action: { kind: 'keep-going', meetingKey: KEY } },
    ]);
    screen.getByRole('button', { name: 'Stop transcript' });
  });

  it('shows no buttons while the text is being written after Stop', async () => {
    await mount(snapshotOf({ state: 'stopping' }));

    expect(screen.queryByRole('group', { name: 'Transcript' })).toBeNull();
  });

  it('lets me press again when an action failed', async () => {
    stubStoryInvoke({
      meeting_recorder_state: snapshotOf({}),
      calendar_chip_act: () => {
        throw new Error('no');
      },
    });
    render(<TranscribeControls />);
    await act(async () => undefined);

    fireEvent.click(screen.getByRole('button', { name: 'Pause transcript' }));
    await act(async () => undefined);

    const button = screen.getByRole('button', { name: 'Pause transcript' });
    expect(button.hasAttribute('disabled')).toBe(false);
  });
});
