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

import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStorySpies,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
} from '../../../../../store/storyHarness';
import { useCallChipStore } from '../../callChipStore';
import type { ChipCall, ChipState } from '../../callChipTypes';
import { useCallExpect } from '.';

type WindowParams = {
  readonly label: string;
};

type CallParams = {
  readonly link: string | null;
};

type ShowParams = {
  readonly state: ChipState;
};

const inWindow = ({ label }: WindowParams): void => {
  Object.defineProperty(window, '__TAURI_INTERNALS__', {
    configurable: true,
    value: {
      metadata: {
        currentWindow: { label },
        currentWebview: { label, windowLabel: label },
      },
    },
  });
};

const callOf = ({ link }: CallParams): ChipCall => ({
  id: 'harborline-sync',
  title: 'Harborline weekly sync',
  start: 1_000,
  end: 2_000,
  key: { sourceId: null, eventUid: 'harborline-sync', occurrenceDate: 1_000 },
  link,
  isLinkTrusted: true,
  people: [],
});

const MEET = callOf({ link: 'https://meet.google.com/abc-defg-hij' });
const ZOOM = callOf({ link: 'https://acme.zoom.us/j/123' });

const told = (): ReadonlyArray<unknown> =>
  storySpies.tauriInvoke.mock.calls
    .filter((call) => call[0] === 'call_presence_expect')
    .map((call) => call[1]);

const show = async ({ state }: ShowParams): Promise<void> => {
  await act(async () => {
    useCallChipStore.setState({ state });
  });
};

const mount = (isOn: boolean) =>
  renderHook((props: { readonly isOn: boolean }) => useCallExpect(props), {
    initialProps: { isOn },
  });

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  resetStorySpies();
  await resetStoryStore();
  useCallChipStore.setState({ state: { kind: 'hidden' } });
  stubStoryInvoke({ call_presence_expect: null });
  inWindow({ label: 'main' });
});

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(window, '__TAURI_INTERNALS__');
});

describe('useCallExpect', () => {
  it('expects nothing while no reminder is on screen', async () => {
    mount(true);
    await act(async () => undefined);
    await show({ state: { kind: 'in-call', call: MEET, joinedAt: 1_000 } });

    expect(told()).toEqual([]);
  });

  it('expects a browser call while the reminder of a meeting is on screen', async () => {
    mount(true);
    await show({ state: { kind: 'soon', call: MEET } });

    expect(told()).toEqual([{ apps: [] }]);
  });

  it('expects the call app of the meeting link too', async () => {
    mount(true);
    await show({ state: { kind: 'countdown', call: ZOOM } });

    expect(told()).toEqual([{ apps: ['zoom'] }]);
  });

  it('keeps expecting through a snooze and a link check', async () => {
    mount(true);
    await show({ state: { kind: 'check-link', call: MEET } });
    await show({ state: { kind: 'snoozed', call: MEET, until: 1_500 } });

    expect(told()).toEqual([{ apps: [] }]);
  });

  it('stops expecting once the reminder gives way to the offer', async () => {
    mount(true);
    await show({ state: { kind: 'soon', call: MEET } });
    await show({ state: { kind: 'offered', call: MEET, app: 'Chrome', offeredAt: 1_200 } });

    expect(told()).toEqual([{ apps: [] }, { apps: null }]);
  });

  it('stops expecting when the hook unmounts', async () => {
    const view = mount(true);
    await show({ state: { kind: 'soon', call: MEET } });
    view.unmount();
    await act(async () => undefined);

    expect(told()).toEqual([{ apps: [] }, { apps: null }]);
  });

  it('expects nothing while the call chip is off', async () => {
    mount(false);
    await show({ state: { kind: 'soon', call: MEET } });

    expect(told()).toEqual([]);
  });

  it('never speaks for a window that is not the main one', async () => {
    inWindow({ label: 'win-northwind' });
    mount(true);
    await show({ state: { kind: 'soon', call: MEET } });

    expect(told()).toEqual([]);
  });

  it('reports a failed send and keeps sending the next one', async () => {
    stubStoryInvoke({
      call_presence_expect: () => {
        throw new Error('northwind presence is down');
      },
    });
    mount(true);
    await show({ state: { kind: 'soon', call: MEET } });
    await show({ state: { kind: 'hidden' } });

    expect(told()).toEqual([{ apps: [] }, { apps: null }]);
  });
});
