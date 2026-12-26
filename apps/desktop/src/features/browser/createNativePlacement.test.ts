// @vitest-environment happy-dom
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { waitFor } from '@testing-library/react';
import { nextSessionId } from '@goodboy/types/testing';
import {
  importStore,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../store/storyHarness';
import type { BrowserTab } from '../../store/slices/browser/types';
import { createNativePlacement } from './createNativePlacement';
import { hideOwnedViews } from './hideOwnedViews';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);

const SESSION_ID = nextSessionId();
const TAB: BrowserTab = {
  id: 'tab-checkout',
  sessionId: SESSION_ID,
  projectId: null,
  url: 'http://localhost:5173/checkout',
  title: 'Checkout',
  position: 0,
  createdAt: 1,
  updatedAt: 1,
};
const PANE_BOUNDS = { x: 720, y: 96, width: 480, height: 720 };
const PAGE_BOUNDS = { x: 320, y: 96, width: 880, height: 720 };

type CommandParams = {
  readonly command: string;
};

let store: StoryStore;

const namesOf = ({ command }: CommandParams): ReadonlyArray<unknown> =>
  storySpies.tauriInvoke.mock.calls
    .filter(([name]) => name === command)
    .map(([, payload]) => payload);

const quiet = () => undefined;

const settle = () => new Promise((resolve) => setImmediate(resolve));

const failHideOnce = () => {
  const handler = storySpies.tauriInvoke.getMockImplementation();
  let hasFailed = false;
  storySpies.tauriInvoke.mockImplementation(async (name?: unknown, args?: unknown) => {
    if (name === 'browser_tab_hide' && !hasFailed) {
      hasFailed = true;
      throw { kind: 'refused', message: 'host-busy' };
    }
    return handler?.(name, args);
  });
};

type RefuseParams = {
  readonly message: string;
  readonly times: number;
};

const refuseShow = ({ message, times }: RefuseParams) => {
  const handler = storySpies.tauriInvoke.getMockImplementation();
  let left = times;
  storySpies.tauriInvoke.mockImplementation(async (name?: unknown, args?: unknown) => {
    if (name === 'browser_tab_show' && left > 0) {
      left -= 1;
      throw { kind: 'refused', message };
    }
    return handler?.(name, args);
  });
};

const holdNextPlace = () => {
  const handler = storySpies.tauriInvoke.getMockImplementation();
  let isHeld = false;
  let release: (error: unknown) => void = quiet;
  storySpies.tauriInvoke.mockImplementation(async (name?: unknown, args?: unknown) => {
    if (name === 'browser_tab_place' && !isHeld) {
      isHeld = true;
      return new Promise((_, reject) => {
        release = reject;
      });
    }
    return handler?.(name, args);
  });
  return {
    fail: () => release({ kind: 'refused', message: 'host-busy' }),
  };
};

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  store.setState({
    browserSessionTabs: { [SESSION_ID]: [TAB] },
    browserLiveTabs: { [SESSION_ID]: { [TAB.id]: 'live-1' } },
  });
  stubStoryInvoke({
    browser_tab_place: null,
    browser_tab_show: null,
    browser_tab_hide: null,
  });
});

describe('one native view, two places', () => {
  it('lets the page take a view the pane showed, and the covered pane never hides it', async () => {
    const pane = createNativePlacement({ sessionId: SESSION_ID, onError: quiet });
    const page = createNativePlacement({ sessionId: SESSION_ID, onError: quiet });

    pane.want({ view: { tab: TAB, bounds: PANE_BOUNDS } });
    await waitFor(() => expect(namesOf({ command: 'browser_tab_show' })).toHaveLength(1));
    page.want({ view: { tab: TAB, bounds: PAGE_BOUNDS } });
    await waitFor(() => expect(namesOf({ command: 'browser_tab_show' })).toHaveLength(2));

    pane.want({ view: null });
    await settle();

    expect(namesOf({ command: 'browser_tab_hide' })).toEqual([]);
    expect(namesOf({ command: 'browser_tab_place' }).at(-1)).toEqual({
      args: { tabId: 'live-1', bounds: PAGE_BOUNDS },
    });

    page.stop();
    await waitFor(() =>
      expect(namesOf({ command: 'browser_tab_hide' })).toEqual([{ args: { tabId: 'live-1' } }]),
    );
  });

  it('shows the view in the pane again once the page lets it go', async () => {
    const pane = createNativePlacement({ sessionId: SESSION_ID, onError: quiet });
    const page = createNativePlacement({ sessionId: SESSION_ID, onError: quiet });
    page.want({ view: { tab: TAB, bounds: PAGE_BOUNDS } });
    await waitFor(() => expect(namesOf({ command: 'browser_tab_show' })).toHaveLength(1));

    page.stop();
    pane.want({ view: { tab: TAB, bounds: PANE_BOUNDS } });

    await waitFor(() => expect(namesOf({ command: 'browser_tab_show' })).toHaveLength(2));
    expect(namesOf({ command: 'browser_tab_place' }).at(-1)).toEqual({
      args: { tabId: 'live-1', bounds: PANE_BOUNDS },
    });
    pane.stop();
  });

  it('keeps the page view shown when the pane retries a hide that failed before the page took it', async () => {
    const pane = createNativePlacement({ sessionId: SESSION_ID, onError: quiet });
    const page = createNativePlacement({ sessionId: SESSION_ID, onError: quiet });
    pane.want({ view: { tab: TAB, bounds: PANE_BOUNDS } });
    await waitFor(() => expect(namesOf({ command: 'browser_tab_show' })).toHaveLength(1));

    failHideOnce();
    pane.want({ view: null });
    await waitFor(() => expect(namesOf({ command: 'browser_tab_hide' })).toHaveLength(1));
    page.want({ view: { tab: TAB, bounds: PAGE_BOUNDS } });
    await waitFor(() => expect(namesOf({ command: 'browser_tab_show' })).toHaveLength(2));

    pane.want({ view: null });
    await settle();

    expect(namesOf({ command: 'browser_tab_hide' })).toHaveLength(1);
    expect(namesOf({ command: 'browser_tab_place' }).at(-1)).toEqual({
      args: { tabId: 'live-1', bounds: PAGE_BOUNDS },
    });
    page.stop();
    await waitFor(() => expect(namesOf({ command: 'browser_tab_hide' })).toHaveLength(2));
  });

  it('lets a pane that still holds the view yield to the page, then take it back', async () => {
    const pane = createNativePlacement({ sessionId: SESSION_ID, onError: quiet });
    const page = createNativePlacement({ sessionId: SESSION_ID, onError: quiet });
    pane.want({ view: { tab: TAB, bounds: PANE_BOUNDS } });
    await waitFor(() => expect(namesOf({ command: 'browser_tab_show' })).toHaveLength(1));
    page.want({ view: { tab: TAB, bounds: PAGE_BOUNDS } });
    await waitFor(() => expect(namesOf({ command: 'browser_tab_show' })).toHaveLength(2));

    pane.want({ view: { tab: TAB, bounds: { ...PANE_BOUNDS, width: 500 } } });
    await settle();

    expect(namesOf({ command: 'browser_tab_show' })).toHaveLength(2);
    expect(namesOf({ command: 'browser_tab_place' }).at(-1)).toEqual({
      args: { tabId: 'live-1', bounds: PAGE_BOUNDS },
    });

    page.stop();
    await waitFor(() => expect(namesOf({ command: 'browser_tab_hide' })).toHaveLength(1));
    pane.want({ view: { tab: TAB, bounds: PANE_BOUNDS } });

    await waitFor(() => expect(namesOf({ command: 'browser_tab_show' })).toHaveLength(3));
    expect(namesOf({ command: 'browser_tab_place' }).at(-1)).toEqual({
      args: { tabId: 'live-1', bounds: PANE_BOUNDS },
    });
    pane.stop();
  });
});

describe('a pane that goes away', () => {
  it('hides its view when it leaves while a move of that view is still failing', async () => {
    const pane = createNativePlacement({ sessionId: SESSION_ID, onError: quiet });
    pane.want({ view: { tab: TAB, bounds: PANE_BOUNDS } });
    await waitFor(() => expect(namesOf({ command: 'browser_tab_show' })).toHaveLength(1));
    const place = holdNextPlace();
    pane.want({ view: { tab: TAB, bounds: { ...PANE_BOUNDS, width: 500 } } });
    await waitFor(() => expect(namesOf({ command: 'browser_tab_place' })).toHaveLength(2));

    pane.stop();
    place.fail();

    await waitFor(() =>
      expect(namesOf({ command: 'browser_tab_hide' })).toEqual([{ args: { tabId: 'live-1' } }]),
    );
  });

  it('tries the hide again after it left when the first hide failed', async () => {
    const pane = createNativePlacement({ sessionId: SESSION_ID, onError: quiet });
    pane.want({ view: { tab: TAB, bounds: PANE_BOUNDS } });
    await waitFor(() => expect(namesOf({ command: 'browser_tab_show' })).toHaveLength(1));
    failHideOnce();

    pane.stop();

    await waitFor(() => expect(namesOf({ command: 'browser_tab_hide' })).toHaveLength(2));
    await settle();
    expect(namesOf({ command: 'browser_tab_hide' })).toHaveLength(2);
  });

  it('hides every view it shows before the window reloads', async () => {
    const pane = createNativePlacement({ sessionId: SESSION_ID, onError: quiet });
    pane.want({ view: { tab: TAB, bounds: PANE_BOUNDS } });
    await waitFor(() => expect(namesOf({ command: 'browser_tab_show' })).toHaveLength(1));

    await hideOwnedViews();

    expect(namesOf({ command: 'browser_tab_hide' })).toEqual([{ args: { tabId: 'live-1' } }]);
    pane.stop();
  });
});

describe('a show the host refused', () => {
  it('still hides the view for a popover, since the host may show it by itself', async () => {
    const pane = createNativePlacement({ sessionId: SESSION_ID, onError: quiet });
    refuseShow({ message: 'profile-busy', times: 1 });
    pane.want({ view: { tab: TAB, bounds: PANE_BOUNDS } });
    await waitFor(() => expect(namesOf({ command: 'browser_tab_show' })).toHaveLength(1));
    await settle();

    pane.want({ view: null });

    await waitFor(() =>
      expect(namesOf({ command: 'browser_tab_hide' })).toEqual([{ args: { tabId: 'live-1' } }]),
    );
    pane.stop();
  });

  it('hides the view when the pane closes after the refusal', async () => {
    const pane = createNativePlacement({ sessionId: SESSION_ID, onError: quiet });
    refuseShow({ message: 'site-unavailable', times: 1 });
    pane.want({ view: { tab: TAB, bounds: PANE_BOUNDS } });
    await waitFor(() => expect(namesOf({ command: 'browser_tab_show' })).toHaveLength(1));
    await settle();

    pane.stop();

    await waitFor(() => expect(namesOf({ command: 'browser_tab_hide' })).toHaveLength(1));
  });

  it('waits for the end of a clear and shows the page with no error', async () => {
    const onError = vi.fn();
    const onShown = vi.fn();
    const pane = createNativePlacement({ sessionId: SESSION_ID, onError, onShown });
    refuseShow({ message: 'profile-busy', times: 2 });

    pane.want({ view: { tab: TAB, bounds: PANE_BOUNDS } });

    await waitFor(() => expect(onShown).toHaveBeenCalled(), { timeout: 3_000 });
    expect(namesOf({ command: 'browser_tab_show' })).toHaveLength(3);
    expect(onError).not.toHaveBeenCalled();
    pane.stop();
  });

  it('asks once and says so when the refusal is not a clear', async () => {
    const onError = vi.fn();
    const pane = createNativePlacement({ sessionId: SESSION_ID, onError });
    refuseShow({ message: 'window-gone', times: 5 });

    pane.want({ view: { tab: TAB, bounds: PANE_BOUNDS } });
    await waitFor(() => expect(onError).toHaveBeenCalledTimes(1));
    pane.want({ view: { tab: TAB, bounds: PANE_BOUNDS } });
    await settle();

    expect(namesOf({ command: 'browser_tab_show' })).toHaveLength(1);
    pane.stop();
  });
});
