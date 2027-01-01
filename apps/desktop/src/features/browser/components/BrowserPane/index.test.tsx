// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { ProjectId, SessionId } from '@goodboy/types';
import { nextProjectId, nextSessionId, nextWorkspaceId } from '@goodboy/types/testing';
import {
  buildStoryProject,
  buildStorySession,
  importStore,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../../store/storyHarness';
import { mountFixture } from '../../../../__tests__/helpers/actionFixtures';
import type { BrowserTab, TabOwner } from '../../../../store/slices/browser/types';
import { ToastProvider } from '../../../../shared/components/Toast';
import { shortcutGlyphs } from '../../../../shared/keyboard/registry';
import { installFakeResizeObserver } from '../../../../test/fakeResizeObserver';
import type { BrowserTabFacts } from '../../types';
import { BrowserPane } from './index';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

const sendRow = (): string => `Add to message${shortcutGlyphs('browser.sendToAgent')}`;

const pinRow = (): string => `Pin to payments-api${shortcutGlyphs('browser.pin')}`;

const WORKSPACE_ID = nextWorkspaceId();
const SESSION_ID = nextSessionId();
const PAYMENTS_API = buildStoryProject({
  id: nextProjectId(),
  workspaceId: WORKSPACE_ID,
  name: 'payments-api',
  rootPath: '/work/payments-api',
});
const VIEW_RECT = { x: 480, y: 96, width: 640, height: 720 };
const LOCAL_PLAN = 'file:///work/harborline/plan.html';

type OpenArgs = {
  readonly args: { readonly sessionId: SessionId; readonly url: string };
};
type TabArgs = { readonly args: { readonly tabId: string } };
type NavigateArgs = { readonly args: { readonly tabId: string; readonly url: string } };
type OpenLocalArgs = {
  readonly args: { readonly sessionId: SessionId; readonly path: string };
};
type NavigateLocalArgs = { readonly args: { readonly tabId: string; readonly path: string } };
type SaveArgs = {
  readonly args: {
    readonly id: string;
    readonly owner: TabOwner;
    readonly url: string;
    readonly title: string;
  };
};
type OwnerArgs = { readonly args: { readonly owner: TabOwner } };
type DeleteArgs = { readonly args: { readonly id: string } };
type MoveArgs = {
  readonly args: { readonly id: string; readonly projectId: ProjectId };
};
type RectParams = { readonly element: Element; readonly rect: typeof VIEW_RECT };
type CommandParams = { readonly command: string };
type PayloadParams = { readonly payload: unknown };
type TypeParams = { readonly text: string };
type FailParams = { readonly command: string; readonly reason: string };

let store: StoryStore;
let rows: BrowserTab[];
let live: BrowserTabFacts[];
let opened: number;

const rowOf = ({ args }: SaveArgs): BrowserTab => ({
  id: args.id,
  sessionId: args.owner.kind === 'session' ? args.owner.sessionId : null,
  projectId: args.owner.kind === 'project' ? args.owner.projectId : null,
  url: args.url,
  title: args.title,
  position: rows.length,
  createdAt: 1,
  updatedAt: 1,
});

const factsOf = ({ args }: OpenArgs): BrowserTabFacts => {
  opened += 1;
  const facts: BrowserTabFacts = {
    id: `live-${opened}`,
    sessionId: args.sessionId,
    url: args.url,
    title: '',
    state: 'live',
    isShown: false,
    hiddenSinceMs: null,
    openerId: null,
    isPasskeyBlocked: false,
  };
  live = [...live, facts];
  return facts;
};

const stubHost = () => {
  stubStoryInvoke({
    browser_tab_rows_list: ({ args }: OwnerArgs) =>
      rows.filter((row) =>
        args.owner.kind === 'session'
          ? row.sessionId === args.owner.sessionId
          : args.owner.kind === 'project' && row.projectId === args.owner.projectId,
      ),
    browser_workspace_tab_rows_list: () => rows,
    browser_tab_row_save: ({ args }: SaveArgs) => {
      const row = rowOf({ args });
      rows = [...rows.filter((existing) => existing.id !== row.id), row];
      return row;
    },
    browser_tab_row_delete: ({ args }: DeleteArgs) => {
      rows = rows.filter((row) => row.id !== args.id);
      return null;
    },
    browser_tab_row_pin: ({ args }: MoveArgs) => {
      const row = rows.find((candidate) => candidate.id === args.id);
      if (row === undefined) {
        throw { kind: 'failed', message: 'tab-row-gone' };
      }
      const moved: BrowserTab = { ...row, sessionId: null, projectId: args.projectId };
      rows = rows.map((candidate) => (candidate.id === args.id ? moved : candidate));
      return moved;
    },
    browser_tab_row_unpin: ({ args }: MoveArgs) => {
      const row = rows.find((candidate) => candidate.id === args.id);
      if (row === undefined) {
        throw { kind: 'failed', message: 'tab-row-gone' };
      }
      const moved: BrowserTab = { ...row, sessionId: SESSION_ID, projectId: null };
      rows = rows.map((candidate) => (candidate.id === args.id ? moved : candidate));
      return moved;
    },
    browser_tab_open: ({ args }: OpenArgs) => factsOf({ args }),
    browser_tab_open_local: ({ args }: OpenLocalArgs) =>
      factsOf({ args: { sessionId: args.sessionId, url: LOCAL_PLAN } }),
    browser_tab_navigate_local: ({ args }: NavigateLocalArgs) => {
      live = live.map((facts) => (facts.id === args.tabId ? { ...facts, url: LOCAL_PLAN } : facts));
      return null;
    },
    browser_tab_list: () => live,
    browser_tab_trail: [],
    browser_profile_isolation: null,
    browser_history_state: null,
    browser_console_read: { doc: null, entries: [], watermark: 0, isHeard: false },
    browser_favicon: null,
    browser_tab_place: null,
    browser_tab_show: ({ args }: TabArgs) => live.find((facts) => facts.id === args.tabId),
    browser_tab_hide: ({ args }: TabArgs) => live.find((facts) => facts.id === args.tabId),
    browser_tab_navigate: ({ args }: NavigateArgs) => {
      live = live.map((facts) => (facts.id === args.tabId ? { ...facts, url: args.url } : facts));
      return null;
    },
    browser_tab_back: null,
    browser_tab_forward: null,
    browser_tab_inspectable: null,
    browser_tab_reload: null,
    browser_tab_close: ({ args }: TabArgs) => {
      live = live.filter((facts) => facts.id !== args.tabId);
      return null;
    },
    browser_tab_passkey_dismiss: ({ args }: TabArgs) => {
      live = live.map((facts) =>
        facts.id === args.tabId
          ? { ...facts, isPasskeyBlocked: false, passkeyAsk: undefined }
          : facts,
      );
      return live.find((facts) => facts.id === args.tabId);
    },
    open_url: null,
  });
};

const failCommand = ({ command, reason }: FailParams) => {
  const handler = storySpies.tauriInvoke.getMockImplementation();
  storySpies.tauriInvoke.mockImplementation(async (name?: unknown, args?: unknown) => {
    if (name === command) {
      throw { kind: 'refused', message: reason };
    }
    return handler?.(name, args);
  });
};

const failOnce = ({ command, reason }: FailParams) => {
  const handler = storySpies.tauriInvoke.getMockImplementation();
  let hasFailed = false;
  storySpies.tauriInvoke.mockImplementation(async (name?: unknown, args?: unknown) => {
    if (name === command && !hasFailed) {
      hasFailed = true;
      throw { kind: 'refused', message: reason };
    }
    return handler?.(name, args);
  });
};

const holdOpens = () => {
  let release: () => void = () => undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const handler = storySpies.tauriInvoke.getMockImplementation();
  storySpies.tauriInvoke.mockImplementation(async (name?: unknown, args?: unknown) => {
    if (name === 'browser_tab_open') {
      await gate;
    }
    return handler?.(name, args);
  });
  return { release: () => release() };
};

type RowName = {
  readonly name: string;
};

const chooseTabRow = async ({ name }: RowName) => {
  fireEvent.click(screen.getByRole('button', { name: 'Page menu' }));
  fireEvent.click(await screen.findByRole('menuitem', { name: 'This tab' }));
  fireEvent.click(await screen.findByRole('menuitem', { name }));
};

const storedRow = (): BrowserTab => ({
  id: 'row-1',
  sessionId: SESSION_ID,
  projectId: null,
  url: 'https://acme.example/',
  title: 'Acme',
  position: 0,
  createdAt: 1,
  updatedAt: 1,
});

const coverView = (): HTMLElement => {
  const menu = document.createElement('div');
  menu.setAttribute('role', 'menu');
  giveRect({ element: menu, rect: { x: 900, y: 120, width: 240, height: 200 } });
  act(() => {
    document.body.append(menu);
  });
  return menu;
};

const pageGoesTo = ({ text }: TypeParams) => {
  live = live.map((facts) => (facts.id === 'live-1' ? { ...facts, url: text } : facts));
  fireEvent.click(screen.getByRole('button', { name: 'Reload' }));
};

const pageAsksForPasskey = () => {
  live = live.map((facts) =>
    facts.id === 'live-1' ? { ...facts, isPasskeyBlocked: true } : facts,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Reload' }));
};

const passkeyNotices = () =>
  screen
    .queryAllByRole('status')
    .filter((candidate) => within(candidate).queryByRole('button', { name: 'Dismiss' }) !== null);

const passkeyNotice = () =>
  waitFor(() => {
    const notice = passkeyNotices()[0];
    if (notice === undefined) {
      throw new Error('The pane shows no passkey notice.');
    }
    return notice;
  });

const hasPasskeyNotice = () => passkeyNotices().length > 0;

const storedUrl = () => store.getState().browserSessionTabs[SESSION_ID]?.[0]?.url;

const argsOf = ({ payload }: PayloadParams): Readonly<Record<string, unknown>> => {
  const args: unknown =
    typeof payload === 'object' && payload !== null ? Reflect.get(payload, 'args') : null;
  return typeof args === 'object' && args !== null ? Object.fromEntries(Object.entries(args)) : {};
};

const callsOf = ({ command }: CommandParams) =>
  storySpies.tauriInvoke.mock.calls
    .filter(([name]) => name === command)
    .map(([, payload]) => argsOf({ payload }));

const giveRect = ({ element, rect }: RectParams) => {
  Object.defineProperty(element, 'getBoundingClientRect', {
    configurable: true,
    value: () => new DOMRect(rect.x, rect.y, rect.width, rect.height),
  });
  Object.defineProperty(element, 'checkVisibility', { configurable: true, value: () => true });
};

const placeView = async () => {
  const view = await waitFor(() => {
    const found = document.querySelector('[data-browser-view]');
    if (found === null) {
      throw new Error('The pane draws no view placeholder yet.');
    }
    return found;
  });
  giveRect({ element: view, rect: VIEW_RECT });
};

const renderPane = () =>
  render(
    <ToastProvider>
      <BrowserPane sessionId={SESSION_ID} onClose={() => undefined} />
    </ToastProvider>,
  );

const openPill = () => {
  fireEvent.click(screen.getByRole('button', { name: /^Edit address/ }));
  return screen.getByRole('combobox', { name: 'Address or search' });
};

const pageTitled = async ({ text }: TypeParams) => {
  live = live.map((facts) => ({ ...facts, title: text }));
  fireEvent.click(screen.getByRole('button', { name: 'Reload' }));
  await screen.findByRole('button', { name: `Edit address, ${text}, localhost:5173` });
};

const typeAddress = async ({ text }: TypeParams) => {
  const field = screen.queryByRole('combobox', { name: 'Address or search' }) ?? openPill();
  fireEvent.change(field, { target: { value: text } });
  const form = field.closest('form');
  if (form === null) {
    throw new Error('The address field sits in no form.');
  }
  await act(async () => {
    fireEvent.submit(form);
  });
};

const openFirstPage = async () => {
  renderPane();
  await typeAddress({ text: 'localhost:5173/checkout' });
  await placeView();
  await waitFor(() => expect(callsOf({ command: 'browser_tab_show' })).toHaveLength(1));
};

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  rows = [];
  live = [];
  opened = 0;
  await resetStoryStore();
  store.setState({
    currentWorkspaceId: WORKSPACE_ID,
    projects: [PAYMENTS_API],
    sessions: [buildStorySession({ id: SESSION_ID, workspaceId: WORKSPACE_ID })],
    sessionProjectMounts: {
      [SESSION_ID]: [mountFixture({ sessionId: SESSION_ID, projectId: PAYMENTS_API.id })],
    },
  });
  stubHost();
});

afterEach(() => {
  cleanup();
});

describe('the browser pane', () => {
  it('drops the line of a failed show once the page is back', async () => {
    failOnce({ command: 'browser_tab_show', reason: 'window-gone' });
    renderPane();
    await typeAddress({ text: 'localhost:5173/checkout' });
    await placeView();
    expect((await screen.findByRole('alert')).textContent).toBe(
      'This window lost the tab. Open the page again.',
    );

    const menu = coverView();
    await waitFor(() => expect(document.querySelector('[data-browser-cover]')).not.toBeNull());
    act(() => {
      menu.remove();
    });

    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
    expect(callsOf({ command: 'browser_tab_show' })).toHaveLength(2);
  });

  it('offers one New tab action while no page is open, which opens the address field', () => {
    renderPane();
    screen.getByText('No page open');

    fireEvent.click(screen.getByRole('button', { name: 'New tab' }));

    expect(screen.getAllByRole('combobox', { name: 'Address or search' })).toHaveLength(1);
  });

  it('shows the new tab in the strip and does not offer New tab a second time', () => {
    renderPane();

    fireEvent.click(screen.getByRole('button', { name: 'New tab' }));

    const strip = screen.getByRole('navigation', { name: 'Browser tabs' });
    expect(within(strip).getByRole('button', { current: 'page' }).textContent).toContain('New tab');
    expect(screen.getAllByRole('button', { name: 'New tab' })).toHaveLength(1);
  });

  it('opens a typed address in a new tab and shows its view where the placeholder is', async () => {
    renderPane();
    screen.getByText('No page open');

    await typeAddress({ text: 'localhost:5173/checkout' });
    await placeView();
    await waitFor(() => expect(callsOf({ command: 'browser_tab_show' })).toHaveLength(1));

    expect(callsOf({ command: 'browser_tab_open' })).toEqual([
      expect.objectContaining({
        sessionId: SESSION_ID,
        workspaceId: WORKSPACE_ID,
        url: 'http://localhost:5173/checkout',
        isShown: false,
      }),
    ]);
    expect(store.getState().browserSessionTabs[SESSION_ID]?.map((tab) => tab.id)).toEqual([
      'live-1',
    ]);
    expect(callsOf({ command: 'browser_tab_place' }).at(-1)).toEqual({
      tabId: 'live-1',
      bounds: VIEW_RECT,
    });
    expect(callsOf({ command: 'browser_tab_show' })).toEqual([{ tabId: 'live-1' }]);
  });

  it('shows one quiet line for words that match nothing and never asks the host to load them', async () => {
    renderPane();

    await typeAddress({ text: 'checkout total' });

    expect(screen.getByRole('status').textContent).toBe('No tab or address matches');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(callsOf({ command: 'browser_tab_open' })).toEqual([]);
  });

  it('opens a typed local file through the local command and shows its path', async () => {
    renderPane();

    await typeAddress({ text: '~/harborline/plan.html' });
    await placeView();
    await waitFor(() => expect(callsOf({ command: 'browser_tab_show' })).toHaveLength(1));

    expect(callsOf({ command: 'browser_tab_open' })).toEqual([]);
    expect(callsOf({ command: 'browser_tab_open_local' })).toEqual([
      expect.objectContaining({
        sessionId: SESSION_ID,
        workspaceId: WORKSPACE_ID,
        path: '~/harborline/plan.html',
        isShown: false,
      }),
    ]);
    expect(storedUrl()).toBe(LOCAL_PLAN);
    await screen.findByRole('button', {
      name: /^Edit address, .*\/work\/harborline\/plan\.html$/,
    });
    screen.getByRole('button', { name: 'Close plan.html' });
    fireEvent.click(screen.getByRole('button', { name: 'Page menu' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'This tab' }));
    const outside = await screen.findByRole('menuitem', { name: 'Open in your browser' });
    expect(outside.getAttribute('aria-disabled')).toBe('true');
  });

  it('moves the shown tab to a typed local file by its live id', async () => {
    await openFirstPage();

    await typeAddress({ text: '/work/harborline/plan.html' });

    expect(callsOf({ command: 'browser_tab_navigate_local' })).toEqual([
      { tabId: 'live-1', path: '/work/harborline/plan.html' },
    ]);
    expect(callsOf({ command: 'browser_tab_navigate' })).toEqual([]);
  });

  it('says why a local file cannot open and keeps the old address', async () => {
    await openFirstPage();
    failCommand({ command: 'browser_tab_navigate_local', reason: 'local-missing' });

    await typeAddress({ text: '~/harborline/gone.html' });

    expect(screen.getByRole('alert').textContent).toBe('No file at that path.');
    expect(storedUrl()).toBe('http://localhost:5173/checkout');
  });

  it('moves the view down when the address error grows the chrome, with no frame loop', async () => {
    const observers = installFakeResizeObserver();
    const frames = vi.spyOn(window, 'requestAnimationFrame');
    try {
      await openFirstPage();
      frames.mockImplementation(() => 0);
      const scheduled = frames.mock.calls.length;
      await waitFor(() => expect(frames.mock.calls.length).toBeGreaterThan(scheduled));
      const placed = callsOf({ command: 'browser_tab_place' }).length;
      failCommand({ command: 'browser_tab_navigate_local', reason: 'local-missing' });

      await typeAddress({ text: '~/harborline/gone.html' });
      screen.getByRole('alert');
      const lower = { ...VIEW_RECT, y: VIEW_RECT.y + 24, height: VIEW_RECT.height - 24 };
      const view = document.querySelector('[data-browser-view]');
      if (view === null) {
        throw new Error('The pane draws no view placeholder.');
      }
      giveRect({ element: view, rect: lower });
      act(() => observers.resizeAll());

      await waitFor(() =>
        expect(callsOf({ command: 'browser_tab_place' }).slice(placed)).toEqual([
          { tabId: 'live-1', bounds: lower },
        ]),
      );
    } finally {
      frames.mockRestore();
      vi.unstubAllGlobals();
    }
  });

  it('navigates the shown tab and steps its history by its live id', async () => {
    await openFirstPage();

    await typeAddress({ text: 'harborline.dev/billing' });
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    fireEvent.click(screen.getByRole('button', { name: 'Forward' }));
    fireEvent.click(screen.getByRole('button', { name: 'Reload' }));

    await waitFor(() => expect(callsOf({ command: 'browser_tab_reload' })).toHaveLength(1));
    expect(callsOf({ command: 'browser_tab_navigate' })).toEqual([
      { tabId: 'live-1', url: 'https://harborline.dev/billing' },
    ]);
    expect(callsOf({ command: 'browser_tab_back' })).toEqual([{ tabId: 'live-1' }]);
    expect(callsOf({ command: 'browser_tab_forward' })).toEqual([{ tabId: 'live-1' }]);
    expect(callsOf({ command: 'browser_tab_open' })).toHaveLength(1);
  });

  it('keeps the old address and says why when the host refuses a navigation', async () => {
    await openFirstPage();
    failCommand({ command: 'browser_tab_navigate', reason: 'not-web-address' });

    await typeAddress({ text: 'acme.example' });

    expect(screen.getByRole('alert').textContent).toBe("That address can't open here.");
    expect(store.getState().browserSessionTabs[SESSION_ID]?.[0]?.url).toBe(
      'http://localhost:5173/checkout',
    );
  });

  it('closes a tab on the host before it deletes its row', async () => {
    await openFirstPage();
    fireEvent.click(screen.getByRole('button', { name: 'Close localhost:5173' }));

    await waitFor(() => expect(store.getState().browserSessionTabs[SESSION_ID]).toEqual([]));
    const order = storySpies.tauriInvoke.mock.calls
      .map(([name]) => name)
      .filter((name) => name === 'browser_tab_close' || name === 'browser_tab_row_delete');
    expect(order).toEqual(['browser_tab_close', 'browser_tab_row_delete']);
    expect(store.getState().browserLiveTabs[SESSION_ID]).toEqual({});
  });

  it('pins the shown tab to the project and keeps showing it', async () => {
    await openFirstPage();

    expect(screen.queryByRole('button', { name: 'Pin to payments-api' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Page menu' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: /^Pin to payments-api/ }));

    await waitFor(() => expect(callsOf({ command: 'browser_tab_row_pin' })).toHaveLength(1));
    fireEvent.click(await screen.findByRole('button', { name: 'Page menu' }));
    await screen.findByRole('menuitem', { name: /^Unpin from payments-api/ });
    expect(callsOf({ command: 'browser_tab_row_pin' })).toEqual([
      expect.objectContaining({ id: 'live-1', sessionId: SESSION_ID, projectId: PAYMENTS_API.id }),
    ]);
    expect(store.getState().browserProjectPins[PAYMENTS_API.id]?.map((pin) => pin.id)).toEqual([
      'live-1',
    ]);
    expect(callsOf({ command: 'browser_tab_hide' })).toEqual([]);

    fireEvent.click(screen.getByRole('menuitem', { name: /^Unpin from payments-api/ }));

    await waitFor(() => expect(callsOf({ command: 'browser_tab_row_unpin' })).toHaveLength(1));
    await waitFor(() => expect(store.getState().browserProjectPins[PAYMENTS_API.id]).toEqual([]));
  });

  it('hides the view while an overlay covers it and shows it again after', async () => {
    await openFirstPage();
    const menu = document.createElement('div');
    menu.setAttribute('role', 'menu');
    giveRect({ element: menu, rect: { x: 900, y: 120, width: 240, height: 200 } });

    act(() => {
      document.body.append(menu);
    });
    await waitFor(() =>
      expect(callsOf({ command: 'browser_tab_hide' })).toEqual([{ tabId: 'live-1' }]),
    );

    act(() => {
      menu.remove();
    });
    await waitFor(() => expect(callsOf({ command: 'browser_tab_show' })).toHaveLength(2));
  });

  it('shows a cover with the title and the reason while a menu hides the page, and none after', async () => {
    await openFirstPage();
    expect(document.querySelector('[data-browser-cover]')).toBeNull();
    const menu = document.createElement('div');
    menu.setAttribute('role', 'menu');
    giveRect({ element: menu, rect: { x: 900, y: 120, width: 240, height: 200 } });

    act(() => {
      document.body.append(menu);
    });
    const cover = await waitFor(() => {
      const found = document.querySelector<HTMLElement>('[data-browser-cover]');
      if (found === null) {
        throw new Error('The pane draws no cover yet.');
      }
      return found;
    });
    expect(cover.getAttribute('data-browser-cover')).toBe('menu');
    expect(cover.textContent).toContain('Hidden for now');
    expect(cover.textContent).toContain('localhost');

    act(() => {
      menu.remove();
    });
    await waitFor(() => expect(callsOf({ command: 'browser_tab_show' })).toHaveLength(2));
    await waitFor(() => expect(document.querySelector('[data-browser-cover]')).toBeNull());
  });

  it('keeps the cover when the host refuses to show the page again', async () => {
    await openFirstPage();
    const menu = document.createElement('div');
    menu.setAttribute('role', 'menu');
    giveRect({ element: menu, rect: { x: 900, y: 120, width: 240, height: 200 } });
    act(() => {
      document.body.append(menu);
    });
    await waitFor(() => expect(document.querySelector('[data-browser-cover]')).not.toBeNull());
    const handler = storySpies.tauriInvoke.getMockImplementation();
    storySpies.tauriInvoke.mockImplementation(async (name?: unknown, args?: unknown) => {
      if (name === 'browser_tab_show') {
        throw { kind: 'refused', message: 'host-busy' };
      }
      return handler?.(name, args);
    });

    act(() => {
      menu.remove();
    });
    await act(() => new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve())));
    await act(() => new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve())));

    expect(document.querySelector('[data-browser-cover]')).not.toBeNull();
  });

  it('hides the view while a studio page covers the session', async () => {
    await openFirstPage();
    const studio = document.createElement('div');
    studio.setAttribute('data-studio-slot', 'content');
    giveRect({ element: studio, rect: { x: 248, y: 40, width: 1192, height: 860 } });

    act(() => {
      document.body.append(studio);
    });

    await waitFor(() =>
      expect(callsOf({ command: 'browser_tab_hide' })).toEqual([{ tabId: 'live-1' }]),
    );
    studio.remove();
  });

  it('leaves the view shown for an overlay elsewhere in the window', async () => {
    await openFirstPage();
    const menu = document.createElement('div');
    menu.setAttribute('role', 'menu');
    giveRect({ element: menu, rect: { x: 8, y: 600, width: 300, height: 240 } });

    act(() => {
      document.body.append(menu);
    });
    await act(() => new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve())));

    expect(callsOf({ command: 'browser_tab_hide' })).toEqual([]);
    menu.remove();
  });

  it('closes a tab whose open answered after a newer open, and keeps only the newer one', async () => {
    let releaseFirst: (() => void) | null = null;
    const handler = storySpies.tauriInvoke.getMockImplementation();
    storySpies.tauriInvoke.mockImplementation(async (name?: unknown, args?: unknown) => {
      if (name === 'browser_tab_open' && opened === 0) {
        const url = argsOf({ payload: args })['url'];
        const facts = factsOf({
          args: { sessionId: SESSION_ID, url: typeof url === 'string' ? url : '' },
        });
        await new Promise<void>((resolve) => {
          releaseFirst = resolve;
        });
        return facts;
      }
      return handler?.(name, args);
    });
    renderPane();

    await typeAddress({ text: 'northwind.example' });
    await typeAddress({ text: 'acme.example' });
    await act(async () => {
      releaseFirst?.();
    });

    await waitFor(() =>
      expect(callsOf({ command: 'browser_tab_close' })).toEqual([{ tabId: 'live-1' }]),
    );
    expect(store.getState().browserSessionTabs[SESSION_ID]?.map((tab) => tab.url)).toEqual([
      'https://acme.example/',
    ]);
  });

  it('closes a tab and drops its row when its row save answered after a newer open', async () => {
    let releaseFirst: (() => void) | null = null;
    let saves = 0;
    const handler = storySpies.tauriInvoke.getMockImplementation();
    storySpies.tauriInvoke.mockImplementation(async (name?: unknown, args?: unknown) => {
      if (name === 'browser_tab_row_save') {
        saves += 1;
        if (saves === 1) {
          await new Promise<void>((resolve) => {
            releaseFirst = resolve;
          });
        }
      }
      return handler?.(name, args);
    });
    renderPane();

    await typeAddress({ text: 'northwind.example' });
    await waitFor(() => expect(saves).toBe(1));
    await typeAddress({ text: 'acme.example' });
    await waitFor(() => expect(callsOf({ command: 'browser_tab_open' })).toHaveLength(2));
    await act(async () => {
      releaseFirst?.();
    });

    await waitFor(() =>
      expect(callsOf({ command: 'browser_tab_close' })).toEqual([{ tabId: 'live-1' }]),
    );
    await waitFor(() =>
      expect(store.getState().browserSessionTabs[SESSION_ID]?.map((tab) => tab.url)).toEqual([
        'https://acme.example/',
      ]),
    );
    expect(store.getState().browserLiveTabs[SESSION_ID]?.['live-1']).toBeUndefined();
  });

  it('retries a hide that failed while an overlay covers the view', async () => {
    await openFirstPage();
    failOnce({ command: 'browser_tab_hide', reason: 'host-busy' });

    const menu = coverView();

    await waitFor(() =>
      expect(callsOf({ command: 'browser_tab_hide' })).toEqual([
        { tabId: 'live-1' },
        { tabId: 'live-1' },
      ]),
    );
    expect(callsOf({ command: 'browser_tab_show' })).toHaveLength(1);
    menu.remove();
  });

  it('retries hiding the old tab when a tab switch could not hide it', async () => {
    await openFirstPage();
    fireEvent.click(screen.getByRole('button', { name: 'New tab' }));
    await typeAddress({ text: 'acme.example' });
    await placeView();
    await waitFor(() =>
      expect(callsOf({ command: 'browser_tab_show' }).at(-1)).toEqual({ tabId: 'live-2' }),
    );
    failOnce({ command: 'browser_tab_hide', reason: 'host-busy' });

    fireEvent.click(screen.getByRole('button', { name: 'localhost:5173' }));
    await placeView();

    await waitFor(() =>
      expect(
        callsOf({ command: 'browser_tab_hide' }).filter((args) => args['tabId'] === 'live-2'),
      ).toHaveLength(2),
    );
    expect(callsOf({ command: 'browser_tab_show' }).at(-1)).toEqual({ tabId: 'live-1' });
  });

  it('never shows a tab whose wake answered after an overlay covered the view', async () => {
    rows = [storedRow()];
    const opens = holdOpens();
    renderPane();
    await placeView();
    await waitFor(() => expect(callsOf({ command: 'browser_tab_open' })).toHaveLength(1));

    const menu = coverView();
    await act(() => new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve())));
    await act(async () => {
      opens.release();
    });
    await act(() => new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve())));

    expect(callsOf({ command: 'browser_tab_show' })).toEqual([]);
    act(() => {
      menu.remove();
    });
    await waitFor(() =>
      expect(callsOf({ command: 'browser_tab_show' })).toEqual([{ tabId: 'live-1' }]),
    );
  });

  it('wakes a tab again on Reload after its first wake failed', async () => {
    rows = [storedRow()];
    failOnce({ command: 'browser_tab_open', reason: 'host-busy' });
    renderPane();
    await placeView();
    await screen.findByRole('alert');
    expect(callsOf({ command: 'browser_tab_show' })).toEqual([]);

    fireEvent.click(screen.getByRole('button', { name: 'Reload' }));

    await waitFor(() =>
      expect(callsOf({ command: 'browser_tab_show' })).toEqual([{ tabId: 'live-1' }]),
    );
    expect(callsOf({ command: 'browser_tab_open' })).toHaveLength(2);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('saves an address the page comes back to after leaving it', async () => {
    await openFirstPage();

    pageGoesTo({ text: 'https://acme.example/billing' });
    await waitFor(() => expect(storedUrl()).toBe('https://acme.example/billing'));
    pageGoesTo({ text: 'http://localhost:5173/checkout' });
    await waitFor(() => expect(storedUrl()).toBe('http://localhost:5173/checkout'));
    pageGoesTo({ text: 'https://acme.example/billing' });

    await waitFor(() => expect(storedUrl()).toBe('https://acme.example/billing'));
  });

  it('saves the live address again after a save failed', async () => {
    await openFirstPage();
    failOnce({ command: 'browser_tab_row_save', reason: 'db-busy' });

    pageGoesTo({ text: 'https://acme.example/billing' });
    await waitFor(() => expect(callsOf({ command: 'browser_tab_row_save' })).toHaveLength(2));
    expect(storedUrl()).toBe('http://localhost:5173/checkout');
    live = live.map((facts) => ({ ...facts, title: 'Billing' }));
    fireEvent.click(screen.getByRole('button', { name: 'Reload' }));

    await waitFor(() => expect(storedUrl()).toBe('https://acme.example/billing'));
  });

  it('shows the host and the path in the pill, not the title, and no address field', async () => {
    await openFirstPage();

    await pageTitled({ text: 'Checkout' });

    const pill = screen.getByRole('button', { name: 'Edit address, Checkout, localhost:5173' });
    expect(pill.textContent).not.toContain('Checkout');
    expect(pill.querySelector('[data-browser-host]')?.textContent).toBe('localhost:5173');
    expect(pill.querySelector('[data-browser-path]')?.textContent).toBe('/checkout');
    expect(screen.queryByRole('combobox', { name: 'Address or search' })).toBeNull();
  });

  it('shows the host once for a tab with no title yet', async () => {
    await openFirstPage();

    const pill = screen.getByRole('button', { name: 'Edit address, localhost:5173' });

    expect(pill.textContent?.split('localhost:5173')).toHaveLength(2);
  });

  it('swaps the pill for the selected address on click and back on Escape', async () => {
    await openFirstPage();

    const field = openPill();

    expect(field).toHaveProperty('value', 'http://localhost:5173/checkout');
    expect(document.activeElement).toBe(field);
    expect(field).toHaveProperty('selectionStart', 0);
    expect(field).toHaveProperty('selectionEnd', 'http://localhost:5173/checkout'.length);
    fireEvent.change(field, { target: { value: 'acme.example' } });
    fireEvent.keyDown(field, { key: 'Escape' });

    const pill = screen.getByRole('button', { name: /^Edit address/ });
    expect(document.activeElement).toBe(pill);
    expect(screen.queryByRole('combobox', { name: 'Address or search' })).toBeNull();
    expect(openPill()).toHaveProperty('value', 'http://localhost:5173/checkout');
  });

  it('leaves focus where the user moved it when the field blurs', async () => {
    await openFirstPage();
    const reload = screen.getByRole('button', { name: 'Reload' });

    openPill();
    act(() => reload.focus());

    expect(document.activeElement).toBe(reload);
    expect(screen.queryByRole('combobox', { name: 'Address or search' })).toBeNull();
  });

  it('swaps the address back for the pill on blur', async () => {
    await openFirstPage();

    fireEvent.blur(openPill());

    screen.getByRole('button', { name: /^Edit address/ });
    expect(screen.queryByRole('combobox', { name: 'Address or search' })).toBeNull();
  });

  it('returns to the pill after a submit navigated the shown tab', async () => {
    await openFirstPage();

    await typeAddress({ text: 'harborline.dev/billing' });

    expect(callsOf({ command: 'browser_tab_navigate' })).toEqual([
      { tabId: 'live-1', url: 'https://harborline.dev/billing' },
    ]);
    screen.getByRole('button', { name: /^Edit address/ });
  });

  it('keeps the field and the refusal when the host refuses a typed address', async () => {
    await openFirstPage();
    failCommand({ command: 'browser_tab_navigate', reason: 'not-web-address' });

    await typeAddress({ text: 'acme.example' });

    expect(screen.getByRole('alert').textContent).toBe("That address can't open here.");
    expect(screen.getByRole('combobox', { name: 'Address or search' })).toHaveProperty(
      'value',
      'acme.example',
    );
    screen.getByRole('listbox', { name: 'Suggestions' });
  });

  it('lists the page hand-off first and four more rows in the page menu', async () => {
    await openFirstPage();

    fireEvent.click(screen.getByRole('button', { name: 'Page menu' }));

    const rows = await screen.findAllByRole('menuitem');
    expect(rows.map((row) => row.textContent)).toEqual([
      sendRow(),
      pinRow(),
      'This tab',
      'DevelopDesktop',
      'Clear data',
    ]);
  });

  it('keeps the page menu at five rows, with no reload or full page row, and Inspect in Safari under Develop on macOS', async () => {
    const agent = vi.spyOn(window.navigator, 'userAgent', 'get');
    agent.mockReturnValue('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)');
    await openFirstPage();

    fireEvent.click(screen.getByRole('button', { name: 'Page menu' }));

    const rows = await screen.findAllByRole('menuitem');
    expect(rows.map((row) => row.textContent)).toEqual([
      sendRow(),
      pinRow(),
      'This tab',
      'DevelopDesktop',
      'Clear data',
    ]);
    expect(rows).toHaveLength(5);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Clear data' }));
    const clearRows = await screen.findAllByRole('menuitem', {
      name: /^Clear (data of|every site)/,
    });
    expect(clearRows.map((row) => row.textContent)).toEqual([
      'Clear data of localhost',
      'Clear every site in this workspace',
    ]);
    fireEvent.click(screen.getByRole('menuitem', { name: 'This tab' }));
    const tabRows = await screen.findAllByRole('menuitem', {
      name: /^(Copy address|Duplicate|Open in your browser|Close tab)$/,
    });
    expect(tabRows.map((row) => row.textContent)).toEqual([
      'Copy address',
      'Duplicate',
      'Open in your browser',
      'Close tab',
    ]);
    fireEvent.click(screen.getByRole('menuitem', { name: /^Develop/ }));
    await screen.findByRole('menuitem', { name: 'Inspect in Safari' });
    expect(screen.queryByRole('menuitem', { name: /^Reload without cache/ })).toBeNull();
    expect(screen.queryByRole('menuitem', { name: 'Open full page' })).toBeNull();
    agent.mockRestore();
  });

  it('keeps Inspect in Safari out of the More menu off macOS', async () => {
    await openFirstPage();

    fireEvent.click(screen.getByRole('button', { name: 'Page menu' }));

    await screen.findAllByRole('menuitem');
    expect(screen.queryByRole('menuitem', { name: 'Inspect in Safari' })).toBeNull();
  });

  it('makes the shown tab inspectable and says where to look', async () => {
    const agent = vi.spyOn(window.navigator, 'userAgent', 'get');
    agent.mockReturnValue('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)');
    await openFirstPage();

    fireEvent.click(screen.getByRole('button', { name: 'Page menu' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: /^Develop/ }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Inspect in Safari' }));

    await waitFor(() =>
      expect(callsOf({ command: 'browser_tab_inspectable' })).toEqual([{ tabId: 'live-1' }]),
    );
    expect((await screen.findByRole('status')).textContent).toBe(
      'Open the Develop menu in Safari and pick this tab.',
    );
    agent.mockRestore();
  });

  it('shows the reason and no hint when the tab cannot be made inspectable', async () => {
    const agent = vi.spyOn(window.navigator, 'userAgent', 'get');
    agent.mockReturnValue('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)');
    await openFirstPage();
    failCommand({ command: 'browser_tab_inspectable', reason: 'unsupported-platform' });

    fireEvent.click(screen.getByRole('button', { name: 'Page menu' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: /^Develop/ }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Inspect in Safari' }));

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Inspect needs macOS 13.3 or later.',
    );
    expect(screen.queryByRole('status')).toBeNull();
    agent.mockRestore();
  });

  it('copies the address from the More menu', async () => {
    await openFirstPage();
    const writeText = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });

    await chooseTabRow({ name: 'Copy address' });

    expect(writeText).toHaveBeenCalledWith('http://localhost:5173/checkout');
  });

  it('copies the address without the clipboard API and says so when the copy fails', async () => {
    await openFirstPage();
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined });
    const execCommand = vi.fn(() => false);
    Object.defineProperty(document, 'execCommand', { configurable: true, value: execCommand });

    await chooseTabRow({ name: 'Copy address' });

    await screen.findByRole('alert');
    expect(execCommand).toHaveBeenCalledWith('copy');
    Reflect.deleteProperty(document, 'execCommand');
  });

  it('duplicates the shown address into a second tab from the More menu', async () => {
    await openFirstPage();

    await chooseTabRow({ name: 'Duplicate' });

    await waitFor(() => expect(callsOf({ command: 'browser_tab_open' })).toHaveLength(2));
    expect(callsOf({ command: 'browser_tab_open' }).map((args) => args['url'])).toEqual([
      'http://localhost:5173/checkout',
      'http://localhost:5173/checkout',
    ]);
    await waitFor(() =>
      expect(store.getState().browserSessionTabs[SESSION_ID]?.map((tab) => tab.id)).toEqual([
        'live-1',
        'live-2',
      ]),
    );
  });

  it('closes the shown tab from the More menu', async () => {
    await openFirstPage();

    await chooseTabRow({ name: 'Close tab' });

    await waitFor(() => expect(store.getState().browserSessionTabs[SESSION_ID]).toEqual([]));
    expect(callsOf({ command: 'browser_tab_close' })).toEqual([{ tabId: 'live-1' }]);
  });

  it('focuses the address field when the pane has no tab', () => {
    renderPane();

    expect(document.activeElement).toBe(
      screen.getByRole('combobox', { name: 'Address or search' }),
    );
  });

  it('dismisses the passkey notice on the host for its own tab', async () => {
    await openFirstPage();
    pageAsksForPasskey();
    const notice = await passkeyNotice();

    fireEvent.click(within(notice).getByRole('button', { name: 'Dismiss' }));

    await waitFor(() => expect(hasPasskeyNotice()).toBe(false));
    expect(callsOf({ command: 'browser_tab_passkey_dismiss' })).toEqual([{ tabId: 'live-1' }]);
  });

  it('keeps the passkey notice and says why when the host refuses a dismiss', async () => {
    await openFirstPage();
    pageAsksForPasskey();
    const notice = await passkeyNotice();
    failCommand({ command: 'browser_tab_passkey_dismiss', reason: 'other-window' });

    fireEvent.click(within(notice).getByRole('button', { name: 'Dismiss' }));

    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toBe('This tab is open in another window.'),
    );
    expect(hasPasskeyNotice()).toBe(true);
  });

  it('hides the view when the pane closes', async () => {
    await openFirstPage();

    cleanup();

    await waitFor(() =>
      expect(callsOf({ command: 'browser_tab_hide' })).toEqual([{ tabId: 'live-1' }]),
    );
  });
});
