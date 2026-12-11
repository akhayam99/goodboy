// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { DRAWER_GUTTER, DrawerColumn, READER_DRAWER_STORAGE_KEY } from '@goodboy/ui';
import { aSession, nextSessionId } from '@goodboy/types/testing';
import { importStore, resetStoryStore, type StoryStore } from '../../store/storyHarness';
import { selectDrawerSizing } from '../../store/slices/drawer/testing/selectDrawerSizing';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);

type ObserverCallback = (entries: ReadonlyArray<{ contentRect: { width: number } }>) => void;

type DriveParams = { readonly initial: number };

const TOOL_DRAWER_STORAGE_KEY = 'goodboy:browser-drawer-width:v1';
const BROWSER_DRAWER_DEFAULT = 720;
const SESSION_ID = nextSessionId();

let store: StoryStore;

const driveColumnWidth = ({ initial }: DriveParams) => {
  const callbacks: ObserverCallback[] = [];
  class DrivenObserver {
    private readonly callback: ObserverCallback;
    constructor(callback: ObserverCallback) {
      this.callback = callback;
      callbacks.push(callback);
    }
    observe() {
      this.callback([{ contentRect: { width: initial } }]);
    }
    disconnect() {}
  }
  vi.stubGlobal('ResizeObserver', DrivenObserver);
  return (width: number) =>
    act(() => {
      callbacks.forEach((callback) => callback([{ contentRect: { width } }]));
    });
};

type RenderParams = { readonly kind?: 'browser' | 'monitoring' };

const renderBrowserPane = ({ kind = 'browser' }: RenderParams = {}) => {
  const { openDrawer } = store.getState();
  if (kind === 'monitoring') {
    openDrawer({ kind: 'monitoring', sessionId: SESSION_ID, payload: null });
  }
  if (kind === 'browser') {
    openDrawer({ kind: 'browser', sessionId: SESSION_ID, payload: null });
  }
  return render(
    <DrawerColumn
      main={<div>session</div>}
      drawer={<div>Harborline docs</div>}
      sizing={selectDrawerSizing(store.getState())}
      ariaLabel="Browser"
      resizeLabel="Resize browser"
    />,
  );
};

const pane = () => screen.getByRole('complementary', { name: 'Browser' });
const handle = () => screen.getByRole('separator', { name: 'Resize browser' });
const trackOf = (width: number): string => `${width + DRAWER_GUTTER}px`;

beforeAll(async () => {
  store = await importStore();
});

beforeEach(async () => {
  await resetStoryStore();
  localStorage.clear();
  store.setState({ sessions: [aSession({ id: SESSION_ID })], currentSessionId: SESSION_ID });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('the tool pane width', () => {
  it('takes a drag past 560 on a wide window for any tool, like the browser', () => {
    driveColumnWidth({ initial: 2600 });
    renderBrowserPane({ kind: 'monitoring' });

    expect(selectDrawerSizing(store.getState())).toBe('tool');
    fireEvent.mouseDown(handle(), { button: 0, clientX: 1500 });
    fireEvent.mouseMove(window, { clientX: 900 });
    fireEvent.mouseUp(window);

    expect(pane().getAttribute('data-drawer-mode')).toBe('push');
    expect(pane().style.width).toBe(trackOf(1320));
  });
});

describe('the browser pane width', () => {
  it('opens in the tool tier, with its own saved width', () => {
    driveColumnWidth({ initial: 2600 });
    renderBrowserPane();

    expect(selectDrawerSizing(store.getState())).toBe('tool');
    expect(pane().getAttribute('data-drawer-sizing')).toBe('tool');
    expect(pane().style.width).toBe(trackOf(BROWSER_DRAWER_DEFAULT));
  });

  it('takes a drag past 1000 on a wide window', () => {
    driveColumnWidth({ initial: 2600 });
    renderBrowserPane();

    fireEvent.mouseDown(handle(), { button: 0, clientX: 1500 });
    fireEvent.mouseMove(window, { clientX: 900 });
    fireEvent.mouseUp(window);

    expect(pane().getAttribute('data-drawer-mode')).toBe('push');
    expect(pane().style.width).toBe(trackOf(1320));
    expect(localStorage.getItem(TOOL_DRAWER_STORAGE_KEY)).toBe('1320');
    expect(localStorage.getItem(READER_DRAWER_STORAGE_KEY)).toBeNull();
  });

  it('clamps a drag on a narrow window to what leaves the session column its 560', () => {
    driveColumnWidth({ initial: 1500 });
    renderBrowserPane();

    fireEvent.mouseDown(handle(), { button: 0, clientX: 1500 });
    fireEvent.mouseMove(window, { clientX: 0 });
    fireEvent.mouseUp(window);

    expect(pane().getAttribute('data-drawer-mode')).toBe('push');
    expect(pane().style.width).toBe(trackOf(876));
    expect(localStorage.getItem(TOOL_DRAWER_STORAGE_KEY)).toBe('876');
  });

  it('restores a saved width after a window resize, clamped to the room it has', () => {
    localStorage.setItem(TOOL_DRAWER_STORAGE_KEY, '1400');
    const resizeTo = driveColumnWidth({ initial: 2600 });
    renderBrowserPane();
    expect(pane().style.width).toBe(trackOf(1400));

    resizeTo(1700);

    expect(pane().getAttribute('data-drawer-mode')).toBe('push');
    expect(pane().style.width).toBe(trackOf(1076));
    expect(localStorage.getItem(TOOL_DRAWER_STORAGE_KEY)).toBe('1400');

    resizeTo(2600);

    expect(pane().style.width).toBe(trackOf(1400));
  });

  it('narrows toward 480 and keeps pushing while 480 fits', () => {
    localStorage.setItem(TOOL_DRAWER_STORAGE_KEY, '1400');
    driveColumnWidth({ initial: 1200 });
    renderBrowserPane();

    expect(pane().getAttribute('data-drawer-mode')).toBe('push');
    expect(pane().style.width).toBe(trackOf(576));
  });

  it('lies over the page once even 480 does not fit', () => {
    localStorage.setItem(TOOL_DRAWER_STORAGE_KEY, '1400');
    driveColumnWidth({ initial: 1000 });
    renderBrowserPane();

    expect(pane().getAttribute('data-drawer-mode')).toBe('overlay');
    expect(pane().style.width).toBe(`${1000 - DRAWER_GUTTER * 2 + DRAWER_GUTTER}px`);
  });
});
