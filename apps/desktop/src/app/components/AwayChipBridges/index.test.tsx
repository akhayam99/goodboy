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

import { act, cleanup, render } from '@testing-library/react';
import type { MeetingRecorderSnapshot } from '@goodboy/types';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStorySpies,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
} from '../../../store/storyHarness';
import { modelStatusOf } from '../../../shared/speechModel/testing/modelStatusOf';
import { ToastProvider } from '../../../shared/components/Toast';
import { AwayChipBridges } from '.';

const RECORDING: MeetingRecorderSnapshot = {
  state: 'recording',
  revision: 3,
  meetingKey: 'harborline-sync',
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
};

type Shown = Readonly<{ view: Readonly<{ kind: string }> }>;

const isShown = (value: unknown): value is Shown =>
  typeof value === 'object' &&
  value !== null &&
  'view' in value &&
  typeof value.view === 'object' &&
  value.view !== null &&
  'kind' in value.view;

const shownKinds = (): ReadonlyArray<string> =>
  storySpies.tauriInvoke.mock.calls
    .filter((call) => call[0] === 'calendar_chip_show')
    .map((call) => call[1])
    .filter(isShown)
    .map((args) => args.view.kind);

beforeAll(async () => {
  await importStore();
  await import('../../../features/calendar/chip/CallChipBridge');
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

describe('the chip bridges on a surface with no header', () => {
  it('send a running transcript to the chip without the header, as on the launcher', async () => {
    stubStoryInvoke({
      meeting_recorder_state: RECORDING,
      transcribe_model_status: () => modelStatusOf({ state: 'ready' }),
      transcribe_set_language: 'auto',
      calendar_alerts_arm: 0,
      calendar_chip_show: null,
      calendar_chip_hide: null,
    });
    render(
      <ToastProvider>
        <AwayChipBridges />
      </ToastProvider>,
    );
    await act(async () => undefined);
    await act(async () => undefined);

    expect(shownKinds()).toContain('transcribing');
    expect(
      storySpies.tauriInvoke.mock.calls.some((call) => call[0] === 'calendar_chip_header'),
    ).toBe(false);
  });
});
