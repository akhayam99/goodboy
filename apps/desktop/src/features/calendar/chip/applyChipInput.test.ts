// @vitest-environment happy-dom

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { waitFor } from '@testing-library/react';
import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';
import { STORE_IMPORT_TIMEOUT_MS, importStore, resetStoryStore } from '../../../store/storyHarness';
import { createInvokeMock } from '../../../test/invokeMock';
import { useCallQuietStore } from '../../notifications/away/callQuietStore';
import { applyChipInput } from './applyChipInput';
import { useCallChipStore } from './callChipStore';
import { useCallChipTranscribeStore } from './callChipTranscribeStore';
import type { ChipCall, ChipState } from './callChipTypes';
import { useCallOfferStore } from './callOfferStore';

const MINUTE = 60_000;
const NOW = Date.UTC(2026, 10, 27, 10, 29);

const SYNC: ChipCall = {
  id: 'northwind-sync',
  title: 'Northwind sync',
  start: NOW + MINUTE,
  end: NOW + 31 * MINUTE,
  key: { sourceId: null, eventUid: 'northwind-sync', occurrenceDate: NOW + MINUTE },
  link: 'https://meet.google.com/abc-defg-hij',
  isLinkTrusted: true,
  people: [],
};

const COUNTDOWN: ChipState = { kind: 'countdown', call: SYNC };

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  useCallChipStore.setState({ state: COUNTDOWN });
  useCallQuietStore.setState({ quiet: null, held: [] });
  useCallChipTranscribeStore.setState({ intent: { kind: 'none' } });
  useCallOfferStore.setState({ handled: [], answered: [], active: null, silencedUntil: 0 });
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
});

afterEach(() => {
  clearMocks();
  vi.useRealTimers();
});

describe('applyChipInput', () => {
  it('keeps Join and banners when the system refuses the link, and joins on retry', async () => {
    let isRefused = true;
    const invoke = createInvokeMock({
      handlers: {
        open_url: () => {
          if (isRefused) {
            throw new Error('no browser is installed');
          }
        },
        db_execute: { rowsAffected: 1 },
        db_select: [],
      },
    });
    mockIPC(invoke);

    applyChipInput({ input: { kind: 'join' }, now: NOW });

    await waitFor(() =>
      expect(useCallChipTranscribeStore.getState().intent).toEqual({
        kind: 'fault',
        title: "Couldn't open the call link",
        reason: 'no browser is installed',
        retry: 'join',
        call: null,
      }),
    );
    expect(useCallChipStore.getState().state).toBe(COUNTDOWN);
    expect(useCallQuietStore.getState().quiet).toBeNull();

    isRefused = false;
    applyChipInput({ input: { kind: 'join' }, now: NOW });

    await waitFor(() => expect(useCallChipStore.getState().state.kind).toBe('offered'));
    expect(useCallQuietStore.getState().quiet).toEqual({ eventId: SYNC.id, until: SYNC.end });
  });

  it('takes the failure card away when a Retry of Join opens the call', async () => {
    let isRefused = true;
    mockIPC(
      createInvokeMock({
        handlers: {
          open_url: () => {
            if (isRefused) {
              throw new Error('no browser is installed');
            }
          },
          db_execute: { rowsAffected: 1 },
          db_select: [],
        },
      }),
    );
    applyChipInput({ input: { kind: 'join' }, now: NOW });
    await waitFor(() => expect(useCallChipTranscribeStore.getState().intent.kind).toBe('fault'));

    isRefused = false;
    applyChipInput({ input: { kind: 'join' }, now: NOW });

    await waitFor(() => expect(useCallChipStore.getState().state.kind).toBe('offered'));
    expect(useCallChipTranscribeStore.getState().intent).toEqual({ kind: 'none' });
  });

  it('drops the late failure of an older try once a newer one opened the call', async () => {
    const refusals: Array<(error: Error) => void> = [];
    let tries = 0;
    mockIPC(
      createInvokeMock({
        handlers: {
          open_url: () => {
            tries += 1;
            if (tries > 1) {
              return undefined;
            }
            return new Promise((_resolve, reject) => {
              refusals.push(reject);
            });
          },
          db_execute: { rowsAffected: 1 },
          db_select: [],
        },
      }),
    );
    applyChipInput({ input: { kind: 'join' }, now: NOW });
    await waitFor(() => expect(refusals).toHaveLength(1));

    applyChipInput({ input: { kind: 'join' }, now: NOW });
    await waitFor(() => expect(useCallChipStore.getState().state.kind).toBe('offered'));
    refusals[0]?.(new Error('no browser is installed'));
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(useCallChipTranscribeStore.getState().intent).toEqual({ kind: 'none' });
    expect(useCallChipStore.getState().state.kind).toBe('offered');
  });

  it('remembers an answered call so its offer and its reminder never come back', () => {
    mockIPC(createInvokeMock({ handlers: {} }));
    useCallChipStore.setState({
      state: {
        kind: 'offered',
        call: SYNC,
        app: 'Chrome',
        offeredAt: NOW,
        isJoined: false,
        reminder: null,
      },
    });

    applyChipInput({ input: { kind: 'hide' }, now: NOW });
    applyChipInput({ input: { kind: 'detected', call: SYNC, app: 'Chrome' }, now: NOW });
    applyChipInput({ input: { kind: 'alert', moment: 'one-minute', call: SYNC }, now: NOW });

    expect(useCallOfferStore.getState().answered).toEqual([SYNC.id]);
    expect(useCallChipStore.getState().state).toEqual({ kind: 'hidden' });
  });
});
